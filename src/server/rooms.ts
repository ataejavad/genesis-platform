import { and, asc, desc, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { jobs, milestones, missions, organizations, partnerServices, partners, projects, roomMembers, roomMessages, roomOffers, rooms } from "@/db/schema";
import type { Actor } from "./actor";
import { actorRef } from "./actor";
import { customerCode as codeFor } from "./delivery-rules";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { realOrg } from "./demo";
import { filterMessage, overLimit, type Risk } from "./room-filter";

/*
 * Missions and rooms: ONE place where companies work together (Javad 2026-12-15, "one platform, three modes").
 *
 *   MISSION (customer)        the company says what it needs and its limits (price, date); we and its Persona look
 *      │ suppliers invited     for suppliers (matching on skills and services) and invite up to three
 *      ▼
 *   REQUEST room (1 : n)      the suppliers see the need without the company's name, ask questions and send offers;
 *      │ "work with this one"  every offer is checked by our team, then compared side by side without names
 *      ▼
 *   DIRECT room (1 : 1)       the chosen supplier and the company go on, with the mission's history linked
 *   PROJECT room (1 : 1)      opened by itself when a supplier takes a job of the company's project
 *
 * The same members, filter and history in every mode. Rules that never change:
 *  - each side sees only "Legend Partner": the customer never learns the supplier's name or contacts, the supplier
 *    sees the customer's code; suppliers in one request room never see each other;
 *  - our filter (room-filter.ts) holds contacts, prices, commitments, complaints and attempts to go around us;
 *  - an AI member (a Persona or an agent) is labelled and stays within the limits its company set;
 *  - choosing, signing and paying is always a person's own button: an offer chosen here becomes an order only after
 *    our team writes the contract, and money moves only through invoices.
 * Missions carry A2A task states (submitted, working, input-required, completed, canceled) and messages A2A parts, so
 * outside agents can later join through a standard door without changing this model.
 */

export type Side = "customer" | "partner" | "us";
export type Viewer = { side: "customer"; orgId: string; name: string } | { side: "partner"; partnerId: string; name: string } | { side: "us"; name: string };
export const CONTACT_TOKEN = "⟦contact⟧";
export const NAME_TOKEN = "⟦name⟧";
const LETTERS = "ABCDEFGH";
const DAY = 864e5;

const by = (a: Actor) => actorRef(a);

/* ───────────── Missions ───────────── */

const MISSION_ASK = [
  /\b(find|need|looking for|search(ing)? for|source)\b.{0,40}\b(suppliers?|vendors?|providers?|contractors?|manufacturers?)\b/i,
  /\b(trova\w*|cerc\w*|serve)\b.{0,40}\b(fornitor\w*|produttor\w*|installator\w*)\b/i,
  /\b(find\w*|such\w*|brauch\w*)\b.{0,40}\b(lieferant\w*|anbieter\w*|dienstleister\w*|hersteller\w*)\b/i,
  /(تأمین[‌ ]?کننده|تامین[‌ ]?کننده).{0,30}(پیدا|می‌خواهم|لازم|بگرد)|(پیدا کن|بگرد).{0,30}(تأمین|تامین)/,
];

/** "Find me a supplier for …" in the chat opens the mission card. */
export const wantsMission = (text: string) => MISSION_ASK.some((re) => re.test(text));

export const missionInput = z.object({
  need: z.string().trim().min(8).max(2000),
  title: z.string().trim().min(3).max(120).optional(),
  maxPriceEur: z.number().int().positive().max(10_000_000).nullable().optional(),
  byDate: z.coerce.date().nullable().optional(),
});

const titleOf = (need: string) => {
  const first = need.split(/[.\n!?]/)[0].trim();
  return (first.length > 70 ? `${first.slice(0, 67).trimEnd()}…` : first) || need.slice(0, 70);
};

/** The company starts a mission; suppliers that fit are invited at once, otherwise our team finds them. */
export async function startMission(db: Db, actor: Actor, orgId: string, input: z.input<typeof missionInput>) {
  const v = missionInput.parse(input);
  const [m] = await db.transaction(async (tx) => {
    const rows = await tx.insert(missions).values({ orgId, title: v.title ?? titleOf(v.need), need: v.need, maxPriceEur: v.maxPriceEur ?? null, byDate: v.byDate ?? null, createdBy: by(actor) }).returning();
    await emit(tx, actor, "mission.started", { type: "mission", id: rows[0].id }, { orgId, title: rows[0].title });
    await audit(tx, actor, "mission.started", { type: "mission", id: rows[0].id }, null, { title: rows[0].title, maxPriceEur: rows[0].maxPriceEur });
    return rows;
  });
  const picks = (await suggestSuppliers(db, m.id)).slice(0, 3);
  if (picks.length) await inviteSuppliers(db, { type: "system", id: "mission-match" }, m.id, picks.map((p) => p.partner.id));
  const [now] = await db.select().from(missions).where(eq(missions.id, m.id));
  return now;
}

const words = (s: string) => new Set(s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/[\s_-]+/).filter((w) => w.length >= 3));

/** Active suppliers whose skills and services fit the need, best first (the reasons are shown to our team). */
export async function suggestSuppliers(db: DbOrTx, missionId: string) {
  const [m] = await db.select().from(missions).where(eq(missions.id, missionId));
  if (!m) throw notFound("mission");
  const [org] = await db.select({ demo: organizations.demo }).from(organizations).where(eq(organizations.id, m.orgId));
  const need = words(`${m.title} ${m.need}`);
  const active = await db.select().from(partners).where(and(eq(partners.status, "active"), eq(partners.demo, Boolean(org?.demo))));
  const services = active.length ? await db.select().from(partnerServices).where(and(inArray(partnerServices.partnerId, active.map((p) => p.id)), eq(partnerServices.active, true))) : [];
  const out = [];
  for (const p of active) {
    const mine = services.filter((s) => s.partnerId === p.id);
    const hits = new Set<string>();
    for (const sk of [...p.skills, ...mine.flatMap((s) => s.skills)]) for (const w of words(sk)) if (need.has(w)) hits.add(sk);
    for (const s of mine) for (const w of words(s.title)) if (need.has(w)) hits.add(s.title);
    if (!hits.size) continue;
    out.push({ partner: p, fit: Math.min(100, 40 + hits.size * 20), why: [...hits].slice(0, 4) });
  }
  return out.sort((a, b) => b.fit - a.fit);
}

/** Opens (or extends) the mission's request room with these suppliers, each under a letter ("Supplier A"). */
export async function inviteSuppliers(db: Db, actor: Actor, missionId: string, partnerIds: string[]) {
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(missions).where(eq(missions.id, missionId)).for("update");
    if (!m) throw notFound("mission");
    if (["completed", "canceled"].includes(m.status)) throw new AppError(409, "mission_closed", "this mission is closed");
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, m.orgId));
    let roomId = m.roomId;
    if (!roomId) {
      const [r] = await tx.insert(rooms).values({ kind: "request", orgId: m.orgId, missionId: m.id, title: m.title, customerCode: codeFor(org.id, org.industry, org.country) }).returning();
      roomId = r.id;
      await tx.insert(roomMembers).values([
        { roomId, side: "customer", alias: r.customerCode },
        { roomId, side: "us", alias: "Legend Partner" },
      ]);
      await systemLine(tx, roomId, { event: "mission_opened", need: m.need, maxPriceEur: m.maxPriceEur, byDate: m.byDate?.toISOString() ?? null });
      await tx.update(missions).set({ roomId, status: "working", updatedAt: new Date() }).where(eq(missions.id, m.id));
    }
    const have = await tx.select().from(roomMembers).where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.side, "partner")));
    const invited: string[] = [];
    for (const pid of partnerIds) {
      if (have.some((h) => h.partnerId === pid) || have.length + invited.length >= LETTERS.length) continue;
      const [p] = await tx.select().from(partners).where(and(eq(partners.id, pid), eq(partners.status, "active")));
      if (!p) continue;
      const letter = LETTERS[have.length + invited.length];
      const [mem] = await tx.insert(roomMembers).values({ roomId, side: "partner", kind: p.kind === "agent" ? "agent" : "person", partnerId: p.id, alias: letter, status: "invited" }).returning();
      invited.push(p.id);
      await systemLine(tx, roomId, { event: "supplier_invited", letter }, "customer");
      await emit(tx, actor, "room.invited", { type: "room", id: roomId }, { partnerId: p.id, memberId: mem.id, title: m.title, missionId: m.id });
    }
    await audit(tx, actor, "mission.suppliers_invited", { type: "mission", id: m.id }, null, { partners: invited });
    return { roomId, invited: invited.length };
  });
}

export async function cancelMission(db: Db, actor: Actor, orgId: string, missionId: string) {
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(missions).where(and(eq(missions.id, missionId), eq(missions.orgId, orgId))).for("update");
    if (!m) throw notFound("mission");
    if (["completed", "canceled"].includes(m.status)) return m;
    await tx.update(missions).set({ status: "canceled", updatedAt: new Date() }).where(eq(missions.id, m.id));
    if (m.roomId) {
      await tx.update(roomOffers).set({ status: "withdrawn" }).where(and(eq(roomOffers.roomId, m.roomId), inArray(roomOffers.status, ["check", "open"])));
      await systemLine(tx, m.roomId, { event: "mission_canceled" });
      await tx.update(rooms).set({ status: "closed", closedAt: new Date() }).where(eq(rooms.id, m.roomId));
    }
    await emit(tx, actor, "mission.canceled", { type: "mission", id: m.id }, { orgId });
    await audit(tx, actor, "mission.canceled", { type: "mission", id: m.id }, { status: m.status }, { status: "canceled" });
    return m;
  });
}

export async function missionsFor(db: DbOrTx, orgId: string) {
  const list = await db.select().from(missions).where(eq(missions.orgId, orgId)).orderBy(desc(missions.updatedAt));
  const ids = list.flatMap((m) => (m.roomId ? [m.roomId] : []));
  const offers = ids.length ? await db.select({ roomId: roomOffers.roomId, status: roomOffers.status }).from(roomOffers).where(inArray(roomOffers.roomId, ids)) : [];
  const sup = ids.length ? await db.select({ roomId: roomMembers.roomId }).from(roomMembers).where(and(inArray(roomMembers.roomId, ids), eq(roomMembers.side, "partner"))) : [];
  return list.map((m) => ({
    ...m,
    suppliers: sup.filter((s) => s.roomId === m.roomId).length,
    offers: offers.filter((o) => o.roomId === m.roomId && ["open", "chosen", "declined"].includes(o.status)).length,
  }));
}

/* ───────────── Project rooms: opened by themselves when a supplier takes a project job ───────────── */

export async function openProjectRoom(db: Db, jobId: string, actor: Actor = { type: "system", id: "rooms" }) {
  return db.transaction(async (tx) => {
    const [job] = await tx.select().from(jobs).where(eq(jobs.id, jobId));
    if (!job?.projectId || !job.partnerId || job.role === "qa") return null;
    const [p] = await tx.select().from(projects).where(eq(projects.id, job.projectId));
    if (!p?.orgId) return null;
    const [old] = await tx.select().from(rooms).where(and(eq(rooms.projectId, p.id), eq(rooms.partnerId, job.partnerId)));
    if (old) return old;
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, p.orgId));
    const [pa] = await tx.select().from(partners).where(eq(partners.id, job.partnerId));
    const [r] = await tx.insert(rooms).values({ kind: "project", orgId: p.orgId, projectId: p.id, partnerId: job.partnerId, jobId: job.id, title: `${p.code} · ${p.title}`, customerCode: job.customerCode ?? codeFor(org.id, org.industry, org.country) }).returning();
    await tx.insert(roomMembers).values([
      { roomId: r.id, side: "customer", alias: r.customerCode },
      { roomId: r.id, side: "partner", kind: pa?.kind === "agent" ? "agent" : "person", partnerId: job.partnerId, alias: "A" },
      { roomId: r.id, side: "us", alias: "Legend Partner" },
    ]);
    await systemLine(tx, r.id, { event: "project_opened", code: p.code, title: p.title });
    await emit(tx, actor, "room.opened", { type: "room", id: r.id }, { kind: "project", projectId: p.id, partnerId: job.partnerId, orgId: p.orgId });
    await audit(tx, actor, "room.opened", { type: "room", id: r.id }, null, { kind: "project", projectId: p.id });
    return r;
  });
}

/** Work events become short lines in the project's rooms, each for the side it concerns. */
export async function roomEvent(db: Db, type: string, subjectId: string | null, payload: Record<string, unknown>) {
  const projectId = String(payload.projectId ?? "");
  if (type === "milestone.ready" || type === "milestone.accepted") {
    if (!projectId) return;
    const list = await db.select({ id: rooms.id }).from(rooms).where(and(eq(rooms.projectId, projectId), eq(rooms.status, "open")));
    for (const r of list) await db.transaction((tx) => systemLine(tx, r.id, { event: type === "milestone.ready" ? "milestone_ready" : "milestone_accepted", title: String(payload.title ?? "") }, type === "milestone.ready" ? "customer" : "all"));
  }
  if (type === "delivery.reviewed" && subjectId) {
    const [j] = await db.select({ projectId: jobs.projectId, partnerId: jobs.partnerId, title: jobs.title }).from(jobs).where(eq(jobs.id, String(payload.jobId ?? "")));
    if (!j?.projectId || !j.partnerId) return;
    const [r] = await db.select({ id: rooms.id }).from(rooms).where(and(eq(rooms.projectId, j.projectId), eq(rooms.partnerId, j.partnerId)));
    if (r) await db.transaction((tx) => systemLine(tx, r.id, { event: payload.accepted ? "delivery_accepted" : "delivery_changes", title: j.title }, "partner"));
  }
  if (type === "project.closed" && subjectId) {
    const list = await db.select({ id: rooms.id }).from(rooms).where(and(eq(rooms.projectId, subjectId), eq(rooms.status, "open")));
    for (const r of list)
      await db.transaction(async (tx) => {
        await systemLine(tx, r.id, { event: "project_closed" });
        await tx.update(rooms).set({ status: "closed", closedAt: new Date() }).where(eq(rooms.id, r.id));
      });
  }
}

async function systemLine(tx: DbOrTx, roomId: string, data: Record<string, unknown>, audience: "all" | Side = "all", toMemberId: string | null = null) {
  await tx.insert(roomMessages).values({ roomId, side: "system", authorKind: "system", body: String(data.event), shown: String(data.event), parts: [{ kind: "data", data }], audience, toMemberId });
  await tx.update(rooms).set({ lastMessageAt: new Date() }).where(eq(rooms.id, roomId));
}

/* ───────────── Who may see a room and what ───────────── */

async function memberOf(db: DbOrTx, roomId: string, v: Viewer) {
  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId));
  if (!room) throw notFound("room");
  const list = await db.select().from(roomMembers).where(eq(roomMembers.roomId, roomId)).orderBy(asc(roomMembers.createdAt));
  let me: (typeof list)[number] | undefined;
  if (v.side === "customer") me = room.orgId === v.orgId ? list.find((m) => m.side === "customer") : undefined;
  else if (v.side === "partner") me = list.find((m) => m.side === "partner" && m.partnerId === v.partnerId && m.status !== "left");
  else me = list.find((m) => m.side === "us");
  if (!me) throw notFound("room");
  return { room, members: list, me };
}

type Msg = typeof roomMessages.$inferSelect;
type Member = typeof roomMembers.$inferSelect;

export function canSee(m: Msg, v: Viewer, me: Member) {
  if (v.side === "us") return true;
  if (m.side === "system") return (m.audience === "all" || m.audience === v.side) && (!m.toMemberId || m.toMemberId === me.id);
  if (m.side === v.side) return v.side === "customer" || m.memberId === me.id;
  if (m.status !== "delivered") return false;
  // suppliers never read each other; a customer's note to one supplier reaches only that one
  if (v.side === "partner" && m.side === "partner") return false;
  if (m.toMemberId && v.side === "partner" && m.toMemberId !== me.id) return false;
  return true;
}

/* ───────────── Writing in a room ───────────── */

export const messageInput = z.object({ text: z.string().trim().min(1).max(4000), toMemberId: z.string().uuid().nullable().optional() });

async function hideFor(tx: DbOrTx, room: typeof rooms.$inferSelect, v: Viewer, me: Member) {
  if (v.side === "customer") {
    const [org] = await tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, room.orgId));
    return [org?.name ?? "", v.name];
  }
  if (v.side === "partner" && me.partnerId) {
    const [p] = await tx.select({ name: partners.name, billing: partners.billingName }).from(partners).where(eq(partners.id, me.partnerId));
    return [p?.name ?? "", p?.billing ?? "", v.name];
  }
  return [];
}

/**
 * A member writes. Our team's messages go straight through; everyone else's pass the filter: ordinary work is
 * delivered at once, risky messages wait for our team (Telegram + Needs you), AI members stay within their limits.
 */
export async function postMessage(db: Db, actor: Actor, roomId: string, v: Viewer, input: z.input<typeof messageInput>, opts: { authorKind?: "person" | "persona" | "agent"; offer?: { priceEur: number } } = {}) {
  const val = messageInput.parse(input);
  return db.transaction(async (tx) => {
    const { room, members, me } = await memberOf(tx, roomId, v);
    if (room.status !== "open") throw new AppError(409, "room_closed", "this room is closed");
    if (val.toMemberId && !(v.side !== "partner" && members.some((m) => m.id === val.toMemberId && m.side === "partner"))) throw new AppError(400, "bad_recipient", "unknown recipient");
    const ai = opts.authorKind === "persona" || opts.authorKind === "agent";
    const f = v.side === "us" ? { shown: val.text, risk: [] as Risk[], hold: false } : filterMessage(val.text, { hide: await hideFor(tx, room, v, me), labels: { contact: CONTACT_TOKEN, name: NAME_TOKEN } });
    if (ai && overLimit(me.limits, opts.offer ?? null, f.risk)) f.risk.push("limit");
    const held = v.side !== "us" && f.risk.length > 0;
    const parts: Record<string, unknown>[] = [{ kind: "text", text: val.text }];
    const [row] = await tx
      .insert(roomMessages)
      .values({ roomId, memberId: me.id, side: v.side, authorKind: opts.authorKind ?? "person", authorName: v.name, toMemberId: val.toMemberId ?? null, body: val.text, shown: f.shown, parts, status: held ? "held" : "delivered", risk: f.risk })
      .returning();
    if (me.status === "invited") await tx.update(roomMembers).set({ status: "active" }).where(eq(roomMembers.id, me.id));
    await tx.update(roomMembers).set({ lastReadAt: new Date() }).where(eq(roomMembers.id, me.id));
    await tx.update(rooms).set({ lastMessageAt: new Date() }).where(eq(rooms.id, roomId));
    if (held) await emit(tx, actor, "room.held", { type: "room_message", id: row.id }, { roomId, side: v.side, risk: f.risk, text: f.shown.slice(0, 300), title: room.title });
    else await emit(tx, actor, "room.message", { type: "room_message", id: row.id }, { roomId, side: v.side, title: room.title });
    await audit(tx, actor, "room.message", { type: "room_message", id: row.id }, null, { roomId, status: row.status, risk: f.risk, authorKind: row.authorKind });
    return row;
  });
}

export const offerInput = z.object({
  priceEur: z.coerce.number().int().positive().max(10_000_000),
  basis: z.enum(["firm", "estimate"]),
  days: z.coerce.number().int().min(1).max(730),
  scope: z.string().trim().min(10).max(1500),
});

/** A supplier's offer in a request room. A price always passes our team before the customer sees it. */
export async function sendOffer(db: Db, actor: Actor, roomId: string, v: Viewer, input: z.input<typeof offerInput>, authorKind: "person" | "persona" | "agent" = "person") {
  if (v.side !== "partner") throw new AppError(403, "forbidden", "only a supplier sends offers");
  const o = offerInput.parse(input);
  return db.transaction(async (tx) => {
    const { room, me } = await memberOf(tx, roomId, v);
    if (room.kind !== "request" || room.status !== "open") throw new AppError(409, "not_open", "this room does not take offers");
    await tx.update(roomOffers).set({ status: "withdrawn" }).where(and(eq(roomOffers.memberId, me.id), inArray(roomOffers.status, ["check", "open"])));
    const f = filterMessage(o.scope, { hide: await hideFor(tx, room, v, me), labels: { contact: CONTACT_TOKEN, name: NAME_TOKEN } });
    const risk: Risk[] = [...new Set<Risk>(["price", ...f.risk])];
    if ((authorKind !== "person") && overLimit(me.limits, { priceEur: o.priceEur }, risk)) risk.push("limit");
    const data = { offer: { priceEur: o.priceEur, basis: o.basis, days: o.days, scope: f.shown } };
    const [msg] = await tx
      .insert(roomMessages)
      .values({ roomId, memberId: me.id, side: "partner", authorKind, authorName: v.name, body: o.scope, shown: f.shown, parts: [{ kind: "text", text: o.scope }, { kind: "data", data }], status: "held", risk })
      .returning();
    const [offer] = await tx.insert(roomOffers).values({ roomId, memberId: me.id, partnerId: v.partnerId, messageId: msg.id, priceEur: o.priceEur, basis: o.basis, days: o.days, scope: f.shown }).returning();
    if (me.status === "invited") await tx.update(roomMembers).set({ status: "active" }).where(eq(roomMembers.id, me.id));
    await tx.update(rooms).set({ lastMessageAt: new Date() }).where(eq(rooms.id, roomId));
    await emit(tx, actor, "room.held", { type: "room_message", id: msg.id }, { roomId, side: "partner", risk, text: `Offer €${o.priceEur} (${o.basis}, ${o.days} days)`, title: room.title, offerId: offer.id });
    await audit(tx, actor, "room.offer_sent", { type: "room_offer", id: offer.id }, null, { priceEur: o.priceEur, basis: o.basis, days: o.days });
    return offer;
  });
}

/* ───────────── Our team decides on held messages ───────────── */

export const decisionInput = z.object({ decision: z.enum(["release", "reject"]), shown: z.string().trim().min(1).max(4000).optional(), note: z.string().trim().max(600).optional() });

export async function decideHeld(db: Db, actor: Actor, messageId: string, input: z.input<typeof decisionInput>) {
  const d = decisionInput.parse(input);
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(roomMessages).where(eq(roomMessages.id, messageId)).for("update");
    if (!m) throw notFound("message");
    if (m.status !== "held") throw new AppError(409, "not_held", "already decided");
    const now = new Date();
    const status = d.decision === "release" ? "delivered" : "rejected";
    await tx.update(roomMessages).set({ status, shown: d.shown ?? m.shown, note: d.note ?? null, decidedBy: by(actor), decidedAt: now }).where(eq(roomMessages.id, m.id));
    const [offer] = await tx.select().from(roomOffers).where(eq(roomOffers.messageId, m.id));
    if (offer) {
      await tx.update(roomOffers).set({ status: d.decision === "release" ? "open" : "withdrawn", scope: d.shown ?? offer.scope }).where(eq(roomOffers.id, offer.id));
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, m.roomId));
      if (d.decision === "release" && room?.missionId) await tx.update(missions).set({ status: "input-required", updatedAt: now }).where(and(eq(missions.id, room.missionId), eq(missions.status, "working")));
    }
    if (d.decision === "reject" && m.memberId) await systemLine(tx, m.roomId, { event: "not_passed", note: d.note ?? null }, m.side as Side, m.memberId);
    await tx.update(rooms).set({ lastMessageAt: now }).where(eq(rooms.id, m.roomId));
    if (d.decision === "release") await emit(tx, actor, "room.message", { type: "room_message", id: m.id }, { roomId: m.roomId, side: m.side, released: true, offer: Boolean(offer) });
    await emit(tx, actor, "room.decided", { type: "room_message", id: m.id }, { roomId: m.roomId, decision: d.decision });
    await audit(tx, actor, "room.decided", { type: "room_message", id: m.id }, { status: "held" }, { status, edited: Boolean(d.shown && d.shown !== m.shown) });
    return { status };
  });
}

export async function heldQueue(db: DbOrTx) {
  return db
    .select({ m: roomMessages, room: rooms, offer: roomOffers, alias: roomMembers.alias, partnerName: partners.name })
    .from(roomMessages)
    .innerJoin(rooms, eq(rooms.id, roomMessages.roomId))
    .leftJoin(roomOffers, eq(roomOffers.messageId, roomMessages.id))
    .leftJoin(roomMembers, eq(roomMembers.id, roomMessages.memberId))
    .leftJoin(partners, eq(partners.id, roomMembers.partnerId))
    .where(eq(roomMessages.status, "held"))
    .orderBy(asc(roomMessages.createdAt));
}

/* ───────────── The customer chooses ───────────── */

/**
 * "Work with this one": the customer's own button. The other offers are declined politely, the mission completes and
 * a 1:1 room opens with the chosen supplier, the mission's history linked. Our team then writes the order and the
 * contract: nothing binds anyone until the customer signs.
 */
export async function chooseOffer(db: Db, actor: Actor, orgId: string, offerId: string) {
  return db.transaction(async (tx) => {
    const [o] = await tx.select().from(roomOffers).where(eq(roomOffers.id, offerId)).for("update");
    if (!o) throw notFound("offer");
    const [room] = await tx.select().from(rooms).where(eq(rooms.id, o.roomId));
    if (!room || room.orgId !== orgId) throw notFound("offer");
    if (o.status !== "open") throw new AppError(409, "not_open", "this offer can no longer be chosen");
    const [mem] = await tx.select().from(roomMembers).where(eq(roomMembers.id, o.memberId));
    const others = await tx.select().from(roomOffers).where(and(eq(roomOffers.roomId, room.id), ne(roomOffers.id, o.id), inArray(roomOffers.status, ["check", "open"])));
    await tx.update(roomOffers).set({ status: "chosen" }).where(eq(roomOffers.id, o.id));
    if (others.length) await tx.update(roomOffers).set({ status: "declined" }).where(inArray(roomOffers.id, others.map((x) => x.id)));
    const [d] = await tx.insert(rooms).values({ kind: "direct", orgId, missionId: room.missionId, partnerId: o.partnerId, title: room.title, customerCode: room.customerCode }).returning();
    await tx.insert(roomMembers).values([
      { roomId: d.id, side: "customer", alias: room.customerCode },
      { roomId: d.id, side: "partner", kind: mem?.kind ?? "person", partnerId: o.partnerId, alias: "A", limits: mem?.limits ?? {} },
      { roomId: d.id, side: "us", alias: "Legend Partner" },
    ]);
    await systemLine(tx, d.id, { event: "chosen", from: room.id, priceEur: o.priceEur, basis: o.basis, days: o.days, scope: o.scope });
    const members = await tx.select().from(roomMembers).where(eq(roomMembers.roomId, room.id));
    for (const x of members.filter((y) => y.side === "partner")) {
      await systemLine(tx, room.id, { event: x.id === o.memberId ? "you_chosen" : "not_chosen", to: d.id }, "partner", x.id);
      if (x.id !== o.memberId) await tx.update(roomMembers).set({ status: "left" }).where(eq(roomMembers.id, x.id));
    }
    await systemLine(tx, room.id, { event: "chosen_customer", letter: mem?.alias ?? "?", to: d.id }, "customer");
    await tx.update(rooms).set({ status: "closed", closedAt: new Date() }).where(eq(rooms.id, room.id));
    if (room.missionId) await tx.update(missions).set({ status: "completed", chosenRoomId: d.id, updatedAt: new Date() }).where(eq(missions.id, room.missionId));
    await emit(tx, actor, "room.offer_chosen", { type: "room_offer", id: o.id }, { orgId, roomId: d.id, partnerId: o.partnerId, priceEur: o.priceEur, basis: o.basis, title: room.title, missionId: room.missionId });
    await audit(tx, actor, "room.offer_chosen", { type: "room_offer", id: o.id }, { status: "open" }, { status: "chosen", declined: others.length });
    return { roomId: d.id };
  });
}

/* ───────────── Reading ───────────── */

export async function roomsFor(db: DbOrTx, v: Viewer) {
  let list: (typeof rooms.$inferSelect)[];
  let mine: Member[] = [];
  if (v.side === "customer") list = await db.select().from(rooms).where(eq(rooms.orgId, v.orgId)).orderBy(desc(rooms.lastMessageAt));
  else if (v.side === "partner") {
    mine = await db.select().from(roomMembers).where(and(eq(roomMembers.partnerId, v.partnerId), ne(roomMembers.status, "left")));
    list = mine.length ? await db.select().from(rooms).where(inArray(rooms.id, mine.map((m) => m.roomId))).orderBy(desc(rooms.lastMessageAt)) : [];
  } else list = await db.select().from(rooms).orderBy(desc(rooms.lastMessageAt)).limit(200);
  if (!list.length) return [];
  const members = await db.select().from(roomMembers).where(inArray(roomMembers.roomId, list.map((r) => r.id)));
  const msgs = await db.select().from(roomMessages).where(inArray(roomMessages.roomId, list.map((r) => r.id))).orderBy(asc(roomMessages.createdAt));
  return list.map((r) => {
    const me = v.side === "partner" ? mine.find((m) => m.roomId === r.id)! : members.find((m) => m.roomId === r.id && m.side === v.side)!;
    const seen = msgs.filter((m) => m.roomId === r.id && me && canSee(m, v, me));
    const unread = me ? seen.filter((m) => m.side !== v.side && (!me.lastReadAt || m.createdAt > me.lastReadAt)).length : 0;
    const last = seen.at(-1);
    return { id: r.id, kind: r.kind, title: r.title, status: r.status, customerCode: r.customerCode, lastAt: r.lastMessageAt ?? r.createdAt, unread, held: msgs.filter((m) => m.roomId === r.id && m.status === "held").length, last: last ? { side: last.side, text: last.side === v.side || v.side === "us" ? last.body : last.shown, event: last.side === "system" ? (last.parts[0] as { data?: { event?: string } })?.data?.event ?? null : null, data: last.side === "system" ? ((last.parts[0] as { data?: Record<string, unknown> })?.data ?? {}) : {} } : null, invited: me?.status === "invited" };
  });
}

export type RoomView = Awaited<ReturnType<typeof roomView>>;

/** Everything a member may see in one room, named from the viewer's side. */
export async function roomView(db: DbOrTx, roomId: string, v: Viewer) {
  const { room, members, me } = await memberOf(db, roomId, v);
  const msgs = await db.select().from(roomMessages).where(eq(roomMessages.roomId, roomId)).orderBy(asc(roomMessages.createdAt));
  const offers = await db.select().from(roomOffers).where(eq(roomOffers.roomId, roomId)).orderBy(asc(roomOffers.priceEur));
  const [mission] = room.missionId ? await db.select().from(missions).where(eq(missions.id, room.missionId)) : [];
  const ownNames = v.side === "us" ? await namesForUs(db, room, members) : {};
  const who = (m: Member | undefined) => {
    if (!m) return { label: "system", key: "system" };
    if (v.side === "us") return { label: ownNames[m.id] ?? m.alias, key: m.side };
    if (m.side === v.side && (v.side === "customer" || m.id === me.id)) return { label: "you", key: "self" };
    if (m.side === "us") return { label: "Legend Partner", key: "us" };
    if (m.side === "customer") return { label: room.customerCode, key: "customer" };
    return { label: room.kind === "request" ? `supplier:${m.alias}` : "team", key: "partner" };
  };
  const visible = msgs.filter((m) => canSee(m, v, me));
  const out = visible.map((m) => {
    const mem = members.find((x) => x.id === m.memberId);
    const own = m.side === v.side && (v.side !== "partner" || m.memberId === me.id);
    const to = m.toMemberId ? members.find((x) => x.id === m.toMemberId) : null;
    return {
      id: m.id,
      side: m.side,
      who: who(mem),
      // a person's own name reaches only their own side and our team
      authorName: own || v.side === "us" ? m.authorName : null,
      ai: m.authorKind === "persona" || m.authorKind === "agent",
      text: own || v.side === "us" ? m.body : m.shown,
      shownOther: v.side === "us" && m.shown !== m.body ? m.shown : null,
      data: (m.parts.find((p) => p.kind === "data") as { data?: Record<string, unknown> } | undefined)?.data ?? null,
      status: m.status,
      risk: m.risk,
      note: own || v.side === "us" ? m.note : null,
      to: to ? who(to).label : null,
      at: m.createdAt.toISOString(),
      own,
    };
  });
  const offersFor =
    v.side === "customer" ? offers.filter((o) => ["open", "chosen", "declined"].includes(o.status)) : v.side === "partner" ? offers.filter((o) => o.memberId === me.id) : offers;
  const supplierMembers = members.filter((m) => m.side === "partner");
  return {
    room: { id: room.id, kind: room.kind, title: room.title, status: room.status, customerCode: room.customerCode, projectId: room.projectId, createdAt: room.createdAt.toISOString() },
    me: { id: me.id, side: me.side },
    // a supplier sees the need and the date, never the company's price limit or how the comparison stands
    mission: mission ? { id: mission.id, need: mission.need, status: v.side === "partner" ? null : mission.status, maxPriceEur: v.side === "partner" ? null : mission.maxPriceEur, byDate: mission.byDate?.toISOString() ?? null, chosenRoomId: v.side === "partner" ? null : mission.chosenRoomId } : null,
    members: members
      .filter((m) => v.side !== "partner" || m.side !== "partner" || m.id === me.id)
      .map((m) => ({ id: m.id, side: m.side, kind: m.kind, status: m.status, label: who(m).label })),
    suppliers: v.side === "partner" ? [] : supplierMembers.map((m) => ({ id: m.id, label: who(m).label, status: m.status })),
    offers: offersFor.map((o) => ({ id: o.id, label: who(members.find((m) => m.id === o.memberId)).label, priceEur: o.priceEur, basis: o.basis, days: o.days, scope: o.scope, status: o.status, overBudget: mission?.maxPriceEur != null && o.priceEur > mission.maxPriceEur })),
    messages: out,
    waiting: waitingFor(room, mission, offers, me, v),
  };
}

async function namesForUs(db: DbOrTx, room: typeof rooms.$inferSelect, members: Member[]) {
  const out: Record<string, string> = {};
  const [org] = await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, room.orgId));
  const pids = members.flatMap((m) => (m.partnerId ? [m.partnerId] : []));
  const ps = pids.length ? await db.select({ id: partners.id, name: partners.name }).from(partners).where(inArray(partners.id, pids)) : [];
  for (const m of members) out[m.id] = m.side === "customer" ? `${org?.name ?? "?"} (customer)` : m.side === "partner" ? `${ps.find((p) => p.id === m.partnerId)?.name ?? "?"} (${m.alias})` : "Legend Partner";
  return out;
}

/** The pinned line on top: what happens now and who it waits for. */
function waitingFor(room: typeof rooms.$inferSelect, mission: typeof missions.$inferSelect | undefined, offers: (typeof roomOffers.$inferSelect)[], me: Member, v: Viewer): { key: string; n?: number } {
  if (room.status === "closed") return { key: "closed" };
  if (room.kind === "request") {
    const open = offers.filter((o) => o.status === "open").length;
    if (v.side === "partner") {
      const mine = offers.filter((o) => o.memberId === me.id && ["check", "open"].includes(o.status));
      return mine.length ? { key: mine[0].status === "check" ? "offerCheck" : "offerWithCustomer" } : { key: "sendOffer" };
    }
    if (open) return { key: "compare", n: open };
    return { key: mission?.status === "submitted" ? "findingSuppliers" : "waitingOffers" };
  }
  if (room.kind === "direct") return { key: "orderNext" };
  return { key: "projectRunning" };
}

export async function markRead(db: Db, roomId: string, v: Viewer) {
  const { me } = await memberOf(db, roomId, v);
  await db.update(roomMembers).set({ lastReadAt: new Date() }).where(eq(roomMembers.id, me.id));
}

/** Unread rooms for the nav badge. */
export async function unreadRooms(db: DbOrTx, v: Viewer) {
  return (await roomsFor(db, v)).filter((r) => r.unread > 0 || r.invited).length;
}

/* ───────────── Watchers ───────────── */

/** Held messages older than `hours` (promise: our team decides within 4 working hours). */
export async function staleHeld(db: DbOrTx, hours = 4, now = new Date()) {
  return db.select({ id: roomMessages.id, roomId: roomMessages.roomId, title: rooms.title, at: roomMessages.createdAt }).from(roomMessages).innerJoin(rooms, eq(rooms.id, roomMessages.roomId)).where(and(eq(roomMessages.status, "held"), lt(roomMessages.createdAt, new Date(now.getTime() - hours * 36e5)), realOrg(rooms.orgId)));
}

/** Missions nobody could be found for, or with no offer two days after the invitations. */
export async function quietMissions(db: DbOrTx, now = new Date()) {
  const list = await db.select().from(missions).where(and(inArray(missions.status, ["submitted", "working"]), lt(missions.updatedAt, new Date(now.getTime() - 2 * DAY)), realOrg(missions.orgId)));
  const ids = list.flatMap((m) => (m.roomId ? [m.roomId] : []));
  const withOffers = new Set(ids.length ? (await db.select({ r: roomOffers.roomId }).from(roomOffers).where(inArray(roomOffers.roomId, ids))).map((x) => x.r) : []);
  return list.filter((m) => !m.roomId || !withOffers.has(m.roomId));
}

/** Chosen suppliers whose direct room still has no word from our team after a working day (the order is ours to write). */
export async function choicesWithoutOrder(db: DbOrTx, now = new Date()) {
  return db.select({ id: rooms.id, title: rooms.title, at: rooms.createdAt }).from(rooms).where(and(eq(rooms.kind, "direct"), eq(rooms.status, "open"), lt(rooms.createdAt, new Date(now.getTime() - DAY)), realOrg(rooms.orgId), sql`not exists (select 1 from room_messages x where x.room_id = ${rooms.id} and x.side = 'us')`));
}

/** For the email: the other side gets one note per quiet spell, not one per message. */
export async function shouldNotify(db: DbOrTx, messageId: string) {
  const [m] = await db.select().from(roomMessages).where(eq(roomMessages.id, messageId));
  if (!m || m.status !== "delivered" || m.side === "system") return [];
  const members = await db.select().from(roomMembers).where(and(eq(roomMembers.roomId, m.roomId), ne(roomMembers.status, "left")));
  const out: Member[] = [];
  for (const r of members) {
    if (r.side === m.side || r.side === "us") continue;
    if (r.side === "partner" && (m.side === "partner" || (m.toMemberId && m.toMemberId !== r.id))) continue;
    // already told: an earlier delivered message since this member last read
    const [earlier] = await db.select({ id: roomMessages.id }).from(roomMessages).where(and(eq(roomMessages.roomId, m.roomId), eq(roomMessages.status, "delivered"), ne(roomMessages.side, r.side), ne(roomMessages.side, "system"), ne(roomMessages.id, m.id), lt(roomMessages.createdAt, m.createdAt), r.lastReadAt ? gt(roomMessages.createdAt, r.lastReadAt) : sql`true`, or(isNull(roomMessages.toMemberId), eq(roomMessages.toMemberId, r.id))));
    if (!earlier) out.push(r);
  }
  return out;
}

/** Milestone titles for a project's room header. */
export async function projectSteps(db: DbOrTx, projectId: string) {
  return db.select({ title: milestones.title, status: milestones.status, dueAt: milestones.dueAt }).from(milestones).where(eq(milestones.projectId, projectId)).orderBy(asc(milestones.seq));
}
