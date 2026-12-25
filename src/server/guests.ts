import { createHash, createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { account, buyerLeads, buyerProfiles, guestInvites, guestSessions, missions, organizations, partners, roomMembers, roomMessages, roomOffers, rooms, user } from "@/db/schema";
import { guestCopy, guestLang } from "@/config/guest-copy";
import type { Actor } from "./actor";
import { isDemo, realOrg } from "./demo";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { queue } from "./notify";
import { openSkills } from "./partners";
import { SKILLS, screen } from "./partner-rules";
import { ensureRequestRoom, inviteSuppliers, nextLetter, systemLine, type Viewer } from "./rooms";

/*
 * Guest entry (Javad 2026-12-25, research https://claude.ai/artifact/SgNxTyBDjhQcgGsRor1C6W): someone found OUTSIDE
 * the platform talks with a company inside it through a private link, without making an account first.
 *
 *   invite (the company: a supplier it knows · our team: link by email or copied for LinkedIn/phone · after our call
 *   to a business found outside) ─► email in the person's language: the need without the company's name, where we got
 *   their address (GDPR art. 14), one link valid 7 days
 *        │ /g/<token>
 *        ▼
 *   "Interested" (name + terms) ─► 6-digit code to that email (30 min, 5 tries) ─► in the room as "Supplier X"
 *   "Not for me" ─► never contacted again for it, personal data scrubbed (only a hash of the address stays)
 *        │
 *        ▼
 *   the room as every supplier sees it: messages through our filter, offers checked by us, translation; replies by
 *   email land in the room (src/server/inbound-email.ts); the browser stays signed in 7 days, then a new code
 *        │ the deal (chosen, order, NDA, confidential files)
 *        ▼
 *   "Create my account" ─► password + what they do ─► supplier application (our check, partner.applied) ─► active:
 *   the same partner record, so every room, offer and message carries over
 *
 * A guest is a partners row with status "guest": rooms, filter, offers, NDA and translation work unchanged. The
 * guest.watch job reminds once (day 3), ends unanswered invitations (day 7), asks "still interested?" in a quiet room
 * (day 25), lets the guest leave at day 30 and scrubs a guest's personal data 90 days after their last activity.
 */

export const GUEST = {
  inviteDays: 7,
  remindDays: 3,
  codeMinutes: 30,
  codeTries: 5,
  codeGapSeconds: 60,
  sessionDays: 7,
  quietAskDays: 25,
  quietLeaveDays: 30,
  keepDays: 90,
  /** outside suppliers a company may invite itself, per mission and per day */
  perMission: 3,
  perOrgDay: 10,
  /** a buyer's link (sent by the company itself on LinkedIn or by phone, often answered late) */
  buyerLinkDays: 30,
} as const;

const DAY = 864e5;
const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const norm = (e: string) => e.trim().toLowerCase();
/** The address as a keyed hash: enough to keep "not for me", useless to anyone who reads the table. */
export const emailHash = (email: string) => createHmac("sha256", secret()).update(`guest-email:${norm(email)}`).digest("hex");
const token = () => randomBytes(24).toString("base64url");
const six = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
const codeHash = (id: string, code: string) => sha(`${id}:${code.replace(/\D/g, "")}`);
export const inviteLink = (t: string) => `${appUrl()}/g/${t}`;
export const roomLink = (roomId: string) => `${appUrl()}/g/room/${roomId}`;

type Invite = typeof guestInvites.$inferSelect;
type Partner = typeof partners.$inferSelect;

/* ───────────── Inviting ───────────── */

export const inviteInput = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).optional().nullable(),
  lang: z.enum(["en", "it", "de", "fa"]).default("en"),
});

export type InviteBy =
  | { source: "company"; orgId: string }
  | { source: "team"; sourceNote: string; send: "email" | "link" }
  | { source: "sourcing"; sourcingLeadId: string; sourceNote?: string; send: "email" | "link" };

/**
 * Invites one outside person into the mission's request room. An address that is already an active supplier is simply
 * invited as a supplier; one that said "not for me" before, or that we turned away, is refused. Returns the private
 * link's token once (our team may copy it into LinkedIn or a phone message; nothing stores it in clear).
 */
export async function inviteGuest(db: Db, actor: Actor, missionId: string, input: z.input<typeof inviteInput>, by: InviteBy, now = new Date()) {
  const v = inviteInput.parse(input);
  const email = norm(v.email);
  const hash = emailHash(email);
  const [existing] = await db.select().from(partners).where(eq(partners.email, email));
  if (existing && ["active", "paused"].includes(existing.status)) {
    const r = await inviteSuppliers(db, actor, missionId, [existing.id]);
    return { kind: "supplier" as const, roomId: r.roomId, token: null, inviteId: null };
  }
  if (existing && existing.status === "rejected") throw new AppError(409, "not_available", "this address cannot be invited");
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(missions).where(eq(missions.id, missionId)).for("update");
    if (!m) throw notFound("mission");
    if (["completed", "canceled"].includes(m.status)) throw new AppError(409, "mission_closed", "this mission is closed");
    if (by.source === "company" && m.orgId !== by.orgId) throw notFound("mission");
    const [said] = await tx.select({ id: guestInvites.id }).from(guestInvites).where(and(eq(guestInvites.emailHash, hash), eq(guestInvites.status, "declined"))).limit(1);
    if (said) throw new AppError(409, "declined_before", "this person asked not to be contacted again");
    if (by.source === "company") {
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(guestInvites).where(and(eq(guestInvites.missionId, m.id), eq(guestInvites.source, "company")));
      if (n >= GUEST.perMission) throw new AppError(429, "too_many", `at most ${GUEST.perMission} outside suppliers per request`);
      const [{ d }] = await tx.select({ d: sql<number>`count(*)::int` }).from(guestInvites).where(and(eq(guestInvites.orgId, m.orgId), eq(guestInvites.source, "company"), gt(guestInvites.createdAt, new Date(now.getTime() - DAY))));
      if (d >= GUEST.perOrgDay) throw new AppError(429, "too_many_today", "too many invitations today");
    }
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, m.orgId));
    const roomId = await ensureRequestRoom(tx, m);
    const demo = Boolean(org?.demo) || isDemo(v.name, email, v.company);
    let partner: Partner | undefined = existing;
    if (!partner) {
      // consent_at records the invitation here; the person's own yes (terms ticked + code) is guest_invites.joined_at
      [partner] = await tx
        .insert(partners)
        .values({ kind: v.company ? "company" : "person", status: "guest", name: v.company || v.name, email, country: org?.country ?? "IT", languages: [v.lang], skills: [], locale: v.lang, consentAt: now, demo })
        .returning();
    }
    const [inRoom] = await tx.select({ id: roomMembers.id }).from(roomMembers).where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.partnerId, partner.id), ne(roomMembers.status, "left")));
    if (inRoom) throw new AppError(409, "already_in_room", "this person is already in the room");
    const t = token();
    const note = by.source === "company" ? null : by.sourceNote?.trim() || null;
    // an earlier invitation of the same person to this room that is still open is replaced (one live link)
    await tx.update(guestInvites).set({ status: "revoked" }).where(and(eq(guestInvites.roomId, roomId), eq(guestInvites.partnerId, partner.id), inArray(guestInvites.status, ["sent", "opened"])));
    const [inv] = await tx
      .insert(guestInvites)
      .values({ orgId: m.orgId, missionId: m.id, roomId, partnerId: partner.id, email, emailHash: hash, name: v.name, company: v.company || null, lang: v.lang, source: by.source, sourceNote: note, sourcingLeadId: by.source === "sourcing" ? by.sourcingLeadId : null, invitedBy: `${actor.type}:${actor.id}`, channel: by.source === "company" ? "email" : by.send, tokenHash: sha(t), expiresAt: new Date(now.getTime() + GUEST.inviteDays * DAY), demo, createdAt: now })
      .returning();
    const send = by.source === "company" ? "email" : by.send;
    if (send === "email") await queueInvite(tx, inv, m, t, "guestInvite");
    await systemLine(tx, roomId, { event: "guest_invited", by: by.source }, "customer");
    await emit(tx, actor, "guest.invited", { type: "guest_invite", id: inv.id }, { roomId, missionId: m.id, orgId: m.orgId, source: by.source, send, demo });
    await audit(tx, actor, "guest.invited", { type: "guest_invite", id: inv.id }, null, { roomId, source: by.source, send, lang: v.lang, sourceNote: note });
    return { kind: "guest" as const, roomId, token: t, inviteId: inv.id };
  });
}

/** The invitation email: the need in short, who asks (never the company's name), where we got the address, the link. */
async function queueInvite(tx: DbOrTx, inv: Invite, m: typeof missions.$inferSelect, t: string, template: "guestInvite" | "guestReminder") {
  if (!inv.email) return;
  const c = guestCopy(inv.lang);
  const need = m.need.length > 400 ? `${m.need.slice(0, 397)}…` : m.need;
  await queue(tx, { audience: "partner", email: inv.email, locale: inv.lang, name: inv.name.split(" ")[0], partnerId: inv.partnerId }, template, { title: m.title, need, source: sourceLine(inv, c), link: inviteLink(t), days: GUEST.inviteDays });
}

/** GDPR art. 14: in the first message, where the address came from. */
export function sourceLine(inv: Pick<Invite, "source" | "sourceNote" | "createdAt">, c = guestCopy("en")) {
  if (inv.source === "company") return c.sourceCompany;
  if (inv.source === "sourcing") return inv.sourceNote ? c.sourceNote.replace("{note}", inv.sourceNote) : c.sourceCall;
  return c.sourceNote.replace("{note}", inv.sourceNote ?? c.sourcePublic);
}

/* ───────────── The person opens the link ───────────── */

async function byToken(db: DbOrTx, t: string) {
  if (!/^[\w-]{20,64}$/.test(t)) return null;
  const [inv] = await db.select().from(guestInvites).where(eq(guestInvites.tokenHash, sha(t)));
  return inv ?? null;
}

export type InviteView = Awaited<ReturnType<typeof openInvite>>;

/**
 * What the landing page shows: the need (in the person's language when a translation exists), the company's code
 * and country, the deadline, why they got it and what happens next. The first opening is logged.
 */
export async function openInvite(db: Db, t: string, now = new Date()) {
  const inv = await byToken(db, t);
  if (!inv) return { state: "gone" as const, lang: "en" };
  const lang = guestLang(inv.lang);
  if (inv.status === "joined") return { state: "joined" as const, lang, roomId: inv.roomId };
  if (inv.status === "declined") return { state: "declined" as const, lang };
  if (inv.status === "revoked" || inv.status === "expired" || inv.expiresAt < now) return { state: "gone" as const, lang };
  if (inv.role === "buyer") return openBuyerInvite(db, inv, now);
  if (!inv.missionId) return { state: "gone" as const, lang };
  const [m] = await db.select().from(missions).where(eq(missions.id, inv.missionId));
  const [room] = await db.select().from(rooms).where(eq(rooms.id, inv.roomId));
  if (!m || !room || room.status !== "open" || ["completed", "canceled"].includes(m.status)) return { state: "closed" as const, lang };
  const [org] = await db.select({ country: organizations.country, industry: organizations.industry }).from(organizations).where(eq(organizations.id, inv.orgId));
  const [opening] = await db.select({ translations: roomMessages.translations }).from(roomMessages).where(and(eq(roomMessages.roomId, room.id), eq(roomMessages.side, "system"), sql`${roomMessages.parts}->0->'data'->>'event' = 'mission_opened'`)).limit(1);
  if (inv.status === "sent") {
    await db.transaction(async (tx) => {
      await tx.update(guestInvites).set({ status: "opened", openedAt: now }).where(and(eq(guestInvites.id, inv.id), eq(guestInvites.status, "sent")));
      await audit(tx, { type: "system", id: "guest" }, "guest.opened", { type: "guest_invite", id: inv.id }, null, null);
    });
  }
  return {
    state: "open" as const,
    role: "supplier" as const,
    seller: null as string | null,
    lang,
    name: inv.name,
    company: inv.company,
    title: opening?.translations[`title:${lang}`] ?? m.title,
    need: opening?.translations[`shown:${lang}`] ?? m.need,
    byDate: m.byDate?.toISOString() ?? null,
    customerCode: room.customerCode,
    country: org?.country ?? null,
    source: sourceLine(inv, guestCopy(lang)),
    expiresAt: inv.expiresAt.toISOString(),
    codeSent: Boolean(inv.codeSentAt && inv.codeExpiresAt && inv.codeExpiresAt > now),
    email: maskEmail(inv.email ?? ""),
    askEmail: false,
  };
}

export const maskEmail = (e: string) => e.replace(/^(.)[^@]*(@.).*(\.[^.]+)$/, "$1•••$2•••$3");

/** "Not for me": never contacted again for it; the address is kept only as a keyed hash, the rest is wiped. */
export async function declineInvite(db: Db, t: string, now = new Date()) {
  const inv = await byToken(db, t);
  if (!inv || !["sent", "opened"].includes(inv.status)) throw new AppError(409, "gone", "this invitation is no longer open");
  await db.transaction(async (tx) => {
    await tx.update(guestInvites).set({ status: "declined", declinedAt: now, email: null, name: "", company: null, codeHash: null }).where(eq(guestInvites.id, inv.id));
    await systemLine(tx, inv.roomId, { event: inv.role === "buyer" ? "buyer_declined" : "guest_declined" }, "customer");
    if (inv.partnerId) await scrubGuest(tx, inv.partnerId);
    const actor: Actor = { type: "system", id: "guest" };
    await emit(tx, actor, "guest.declined", { type: "guest_invite", id: inv.id }, { roomId: inv.roomId, orgId: inv.orgId, demo: inv.demo });
    await audit(tx, actor, "guest.declined", { type: "guest_invite", id: inv.id }, { status: inv.status }, { status: "declined" });
  });
}

/* ───────────── Email code → in the room ───────────── */

export const joinInput = z.object({ name: z.string().trim().min(2).max(120), consent: z.literal(true), email: z.string().trim().email().max(200).optional() });

/** "Interested": name + terms, then a 6-digit code to the invited address. `code` comes back for demo invitations only. */
export async function requestCode(db: Db, t: string, input: z.input<typeof joinInput>, now = new Date()) {
  const v = joinInput.parse(input);
  const inv = await byToken(db, t);
  if (!inv || !["sent", "opened"].includes(inv.status) || inv.expiresAt < now) throw new AppError(409, "gone", "this invitation is no longer open");
  // a buyer's link carries no address (the company sent it on LinkedIn or by phone): the buyer gives the one the code goes to
  if (!inv.email) return sendCode(db, { ...inv, name: v.name, email: await claimEmail(db, inv, v.email) }, now);
  return sendCode(db, { ...inv, name: v.name }, now);
}

/** The address a buyer typed becomes the guest's address (one record per address: an existing one is refused). */
async function claimEmail(db: Db, inv: Invite, typed: string | undefined) {
  if (!typed) throw new AppError(400, "email_needed", "your email is needed for the code");
  const email = norm(typed);
  const [other] = await db.select({ id: partners.id }).from(partners).where(and(eq(partners.email, email), ne(partners.id, inv.partnerId ?? randomUUID())));
  if (other) throw new AppError(409, "email_in_use", "this address already has a record with us: write to us or use another address");
  await db.update(partners).set({ email, updatedAt: new Date() }).where(eq(partners.id, inv.partnerId!));
  await db.update(guestInvites).set({ email }).where(eq(guestInvites.id, inv.id));
  return email;
}

async function sendCode(db: Db, inv: Invite, now: Date) {
  if (inv.codeSentAt && now.getTime() - inv.codeSentAt.getTime() < GUEST.codeGapSeconds * 1000) throw new AppError(429, "wait", "a code was just sent; wait a minute");
  const code = six();
  await db.transaction(async (tx) => {
    await tx.update(guestInvites).set({ name: inv.name, codeHash: codeHash(inv.id, code), codeSentAt: now, codeExpiresAt: new Date(now.getTime() + GUEST.codeMinutes * 6e4), codeAttempts: 0 }).where(eq(guestInvites.id, inv.id));
    await queue(tx, { audience: "partner", email: inv.email!, locale: inv.lang, name: inv.name.split(" ")[0], partnerId: inv.partnerId }, "guestCode", { code, minutes: GUEST.codeMinutes });
    await audit(tx, { type: "system", id: "guest" }, "guest.code_sent", { type: "guest_invite", id: inv.id }, null, null);
  });
  return { sent: true as const, demo: inv.demo, code };
}

async function checkCode(db: Db, inv: Invite, code: string, now: Date) {
  if (!inv.codeHash || !inv.codeExpiresAt || inv.codeExpiresAt < now) throw new AppError(400, "code_expired", "the code has expired; ask for a new one");
  if (inv.codeAttempts >= GUEST.codeTries) throw new AppError(429, "too_many_tries", "too many tries; ask for a new code");
  if (codeHash(inv.id, code) !== inv.codeHash) {
    await db.update(guestInvites).set({ codeAttempts: inv.codeAttempts + 1 }).where(eq(guestInvites.id, inv.id));
    throw new AppError(400, "wrong_code", "wrong code");
  }
}

/**
 * The right code: the person joins the room under the next free letter (first time) and gets a browser session.
 * Returns the session token for the cookie.
 */
export async function verifyCode(db: Db, t: string, code: string, now = new Date()) {
  const inv = await byToken(db, t);
  if (!inv || !inv.partnerId || !["sent", "opened"].includes(inv.status) || inv.expiresAt < now) throw new AppError(409, "gone", "this invitation is no longer open");
  await checkCode(db, inv, code, now);
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(rooms).where(eq(rooms.id, inv.roomId)).for("update");
    if (!room || room.status !== "open") throw new AppError(409, "closed", "this request is closed");
    const letter = await nextLetter(tx, room.id);
    if (!letter) throw new AppError(409, "room_full", "this request already has enough suppliers");
    const [mem] = await tx.insert(roomMembers).values({ roomId: room.id, side: "partner", kind: "person", partnerId: inv.partnerId!, alias: letter, status: "invited", lang: inv.lang }).returning();
    await tx.update(guestInvites).set({ status: "joined", joinedAt: now, memberId: mem.id, codeHash: null }).where(eq(guestInvites.id, inv.id));
    await tx.update(partners).set({ consentAt: now, updatedAt: now }).where(eq(partners.id, inv.partnerId!));
    await systemLine(tx, room.id, inv.role === "buyer" ? { event: "buyer_joined", name: inv.name } : { event: "guest_joined", letter }, "customer");
    // the buyer answered: the company's buyer list moves on by itself (contacted → replied)
    if (inv.buyerLeadId) await tx.update(buyerLeads).set({ status: "replied", repliedAt: now }).where(and(eq(buyerLeads.id, inv.buyerLeadId), inArray(buyerLeads.status, ["approved", "contacted"])));
    const session = await newSession(tx, inv.partnerId!, inv.name, now);
    const actor: Actor = { type: "guest", id: inv.partnerId! };
    await emit(tx, actor, "guest.joined", { type: "guest_invite", id: inv.id }, { roomId: room.id, orgId: inv.orgId, partnerId: inv.partnerId, memberId: mem.id, letter, title: room.title, role: inv.role, demo: inv.demo });
    await audit(tx, actor, "guest.joined", { type: "guest_invite", id: inv.id }, { status: inv.status }, { status: "joined", letter });
    return { session, roomId: room.id };
  });
}

/**
 * A guest comes back after 7 days (or on another device) from a room email: a new code to the address they joined
 * with. The answer never says whether the address is in the room (no lookup of who is invited where).
 */
export async function requestRoomCode(db: Db, roomId: string, email: string, now = new Date()) {
  const inv = await joinedInvite(db, roomId, email);
  if (!inv) return { sent: true as const, demo: false, code: null };
  return sendCode(db, inv, now);
}

export async function verifyRoomCode(db: Db, roomId: string, email: string, code: string, now = new Date()) {
  const inv = await joinedInvite(db, roomId, email);
  if (!inv) throw new AppError(400, "wrong_code", "wrong code");
  await checkCode(db, inv, code, now);
  return db.transaction(async (tx) => {
    await tx.update(guestInvites).set({ codeHash: null }).where(eq(guestInvites.id, inv.id));
    const session = await newSession(tx, inv.partnerId!, inv.name, now);
    await audit(tx, { type: "guest", id: inv.partnerId! }, "guest.signed_in", { type: "guest_invite", id: inv.id }, null, null);
    return { session, roomId };
  });
}

async function joinedInvite(db: DbOrTx, roomId: string, email: string) {
  if (!/^[0-9a-f-]{36}$/.test(roomId)) return null;
  const [row] = await db
    .select({ inv: guestInvites })
    .from(guestInvites)
    .innerJoin(partners, eq(partners.id, guestInvites.partnerId))
    .innerJoin(roomMembers, eq(roomMembers.id, guestInvites.memberId))
    .where(and(eq(guestInvites.roomId, roomId), eq(guestInvites.status, "joined"), eq(guestInvites.email, norm(email)), inArray(partners.status, ["guest", "applied"]), ne(roomMembers.status, "left")))
    .orderBy(desc(guestInvites.joinedAt))
    .limit(1);
  return row?.inv ?? null;
}

/* ───────────── Sessions ───────────── */

async function newSession(tx: DbOrTx, partnerId: string, name: string, now: Date) {
  const t = token();
  await tx.insert(guestSessions).values({ tokenHash: sha(t), partnerId, name: name || "Guest", expiresAt: new Date(now.getTime() + GUEST.sessionDays * DAY), createdAt: now });
  return t;
}

export type Guest = { partner: Partner; name: string; sessionId: string };

/** The guest behind a browser cookie: only while they are a guest or their account waits for our check. */
export async function guestFromSession(db: DbOrTx, t: string | null | undefined, now = new Date()): Promise<Guest | null> {
  if (!t || !/^[\w-]{20,64}$/.test(t)) return null;
  const [row] = await db.select({ s: guestSessions, p: partners }).from(guestSessions).innerJoin(partners, eq(partners.id, guestSessions.partnerId)).where(and(eq(guestSessions.tokenHash, sha(t)), gt(guestSessions.expiresAt, now)));
  if (!row || !["guest", "applied"].includes(row.p.status)) return null;
  if (!row.s.lastSeenAt || now.getTime() - row.s.lastSeenAt.getTime() > 36e5) await db.update(guestSessions).set({ lastSeenAt: now }).where(eq(guestSessions.id, row.s.id));
  return { partner: row.p, name: row.s.name, sessionId: row.s.id };
}

export async function endGuestSession(db: DbOrTx, t: string | null | undefined) {
  if (t) await db.delete(guestSessions).where(eq(guestSessions.tokenHash, sha(t)));
}

export const guestViewer = (g: Guest): Viewer => ({ side: "partner", partnerId: g.partner.id, name: g.name });
export const guestActor = (g: Guest): Actor => ({ type: "guest", id: g.partner.id });

/** What the guest's banner says: still a guest, account waiting for our check, chosen by the company. */
export async function guestBanner(db: DbOrTx, partnerId: string, roomId: string) {
  const [p] = await db.select({ status: partners.status }).from(partners).where(eq(partners.id, partnerId));
  const [chosen] = await db.select({ id: roomOffers.id }).from(roomOffers).where(and(eq(roomOffers.partnerId, partnerId), inArray(roomOffers.status, ["chosen", "ordered"]))).limit(1);
  const [room] = await db.select({ kind: rooms.kind, code: rooms.customerCode }).from(rooms).where(eq(rooms.id, roomId));
  return { status: (p?.status ?? "guest") as "guest" | "applied", chosen: Boolean(chosen) || room?.kind === "direct", seller: room?.kind === "sale" ? room.code : null };
}

/* ───────────── The deal: from guest to account ───────────── */

export const accountInput = z.object({
  password: z.string().min(12).max(200),
  skills: z.array(z.enum(SKILLS.map((s) => s.id) as [string, ...string[]])).min(1).max(8),
  country: z.string().trim().length(2),
});

/**
 * "Create my account": a password and what they do. The same partner record becomes a supplier application (our
 * check, Javad's accept/reject on his phone); once active they sign in at /partner and find every room they were in.
 */
export async function becomeAccount(db: Db, g: Guest, input: z.input<typeof accountInput>, now = new Date()) {
  const v = accountInput.parse(input);
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(partners).where(eq(partners.id, g.partner.id)).for("update");
    if (!p || p.status !== "guest") throw new AppError(409, "not_guest", "this account already exists");
    const [asBuyer] = await tx.select({ id: guestInvites.id }).from(guestInvites).where(and(eq(guestInvites.partnerId, p.id), eq(guestInvites.role, "buyer"))).limit(1);
    if (asBuyer) throw new AppError(409, "buyer_account", "a buyer's account is made with the order, not as a supplier");
    const [taken] = await tx.select({ id: user.id }).from(user).where(eq(user.email, p.email));
    if (taken) throw new AppError(409, "account_exists", "an account with this email exists: sign in instead");
    const [u] = await tx.insert(user).values({ id: randomUUID(), name: g.name, email: p.email, emailVerified: true, role: "partner" }).returning();
    await tx.insert(account).values({ id: randomUUID(), accountId: u.id, providerId: "credential", userId: u.id, password: await hashPassword(v.password) });
    const screening = screen({ skills: v.skills, links: [], languages: p.languages, pitch: null }, await openSkills(tx));
    await tx.update(partners).set({ status: "applied", userId: u.id, skills: v.skills, country: v.country.toUpperCase(), screening, updatedAt: now }).where(eq(partners.id, p.id));
    const actor: Actor = { type: "guest", id: p.id };
    await emit(tx, actor, "partner.applied", { type: "partner", id: p.id }, { name: p.name, kind: p.kind, country: v.country.toUpperCase(), skills: v.skills, score: screening.score, guest: true });
    await audit(tx, actor, "guest.account_created", { type: "partner", id: p.id }, { status: "guest" }, { status: "applied", skills: v.skills });
    return { status: "applied" as const };
  });
}

/* ───────────── Personal data ───────────── */

/**
 * A guest who is in no open room and has no live invitation keeps no personal data: name and address are replaced
 * (the record stays because offers and messages point at it). Accounts (applied / active) are never touched here.
 */
export async function scrubGuest(tx: DbOrTx, partnerId: string) {
  const [p] = await tx.select().from(partners).where(eq(partners.id, partnerId));
  if (!p || p.status !== "guest") return false;
  const [live] = await tx.select({ id: guestInvites.id }).from(guestInvites).where(and(eq(guestInvites.partnerId, partnerId), inArray(guestInvites.status, ["sent", "opened"]))).limit(1);
  const [open] = await tx.select({ id: roomMembers.id }).from(roomMembers).innerJoin(rooms, eq(rooms.id, roomMembers.roomId)).where(and(eq(roomMembers.partnerId, partnerId), ne(roomMembers.status, "left"), eq(rooms.status, "open"))).limit(1);
  if (live || open) return false;
  await tx.update(partners).set({ name: "Former guest", email: `guest-${partnerId}@invalid`, languages: [], links: [], pitch: null, billingName: null, iban: null, status: "removed", updatedAt: new Date() }).where(eq(partners.id, partnerId));
  await tx.update(guestInvites).set({ email: null, name: "", company: null }).where(eq(guestInvites.partnerId, partnerId));
  await tx.delete(guestSessions).where(eq(guestSessions.partnerId, partnerId));
  return true;
}

/* ───────────── Watcher (daily) ───────────── */

/**
 * guest.watch: one reminder on day 3 (a fresh link: the old one stops working), invitations nobody answered end on
 * day 7, "still interested?" in a room where nobody wrote for 25 days, the guest leaves at day 30, and guests who
 * left everything are scrubbed. Demo invitations run the same way.
 */
export async function guestWatch(db: Db, now = new Date()) {
  const out = { reminded: 0, expired: 0, asked: 0, left: 0, scrubbed: 0 };
  const sys: Actor = { type: "system", id: "guest.watch" };
  const remind = await db.select().from(guestInvites).where(and(inArray(guestInvites.status, ["sent", "opened"]), isNull(guestInvites.remindedAt), isNotNull(guestInvites.email), eq(guestInvites.channel, "email"), lt(guestInvites.createdAt, new Date(now.getTime() - GUEST.remindDays * DAY)), gt(guestInvites.expiresAt, now)));
  for (const inv of remind) {
    await db.transaction(async (tx) => {
      const [m] = inv.missionId ? await tx.select().from(missions).where(eq(missions.id, inv.missionId)) : [];
      if (!m || ["completed", "canceled"].includes(m.status)) return;
      const t = token();
      await tx.update(guestInvites).set({ tokenHash: sha(t), remindedAt: now }).where(eq(guestInvites.id, inv.id));
      await queueInvite(tx, { ...inv, tokenHash: sha(t) }, m, t, "guestReminder");
      out.reminded++;
    });
  }
  const ended = await db.select().from(guestInvites).where(and(inArray(guestInvites.status, ["sent", "opened"]), lt(guestInvites.expiresAt, now)));
  for (const inv of ended) {
    await db.transaction(async (tx) => {
      await tx.update(guestInvites).set({ status: "expired", email: null, codeHash: null }).where(eq(guestInvites.id, inv.id));
      await systemLine(tx, inv.roomId, { event: inv.role === "buyer" ? "buyer_expired" : "guest_expired" }, "customer");
      if (inv.partnerId) await scrubGuest(tx, inv.partnerId);
      await audit(tx, sys, "guest.expired", { type: "guest_invite", id: inv.id }, { status: inv.status }, { status: "expired" });
      out.expired++;
    });
  }
  // quiet rooms: the guest (still a guest, in an open room) hears nothing and says nothing for 25 days
  const joined = await db
    .select({ inv: guestInvites, last: rooms.lastMessageAt, roomCreated: rooms.createdAt, title: rooms.title, memberStatus: roomMembers.status })
    .from(guestInvites)
    .innerJoin(rooms, eq(rooms.id, guestInvites.roomId))
    .innerJoin(roomMembers, eq(roomMembers.id, guestInvites.memberId))
    .innerJoin(partners, eq(partners.id, guestInvites.partnerId))
    .where(and(eq(guestInvites.status, "joined"), eq(rooms.status, "open"), ne(roomMembers.status, "left"), eq(partners.status, "guest")));
  for (const j of joined) {
    const last = j.last ?? j.roomCreated;
    const quiet = (now.getTime() - Math.max(last.getTime(), j.inv.joinedAt?.getTime() ?? 0)) / DAY;
    if (quiet >= GUEST.quietLeaveDays && j.inv.quietAskedAt) {
      await db.transaction(async (tx) => {
        await tx.update(roomMembers).set({ status: "left" }).where(eq(roomMembers.id, j.inv.memberId!));
        await systemLine(tx, j.inv.roomId, { event: "guest_left" }, "customer");
        await audit(tx, sys, "guest.left", { type: "guest_invite", id: j.inv.id }, null, { quietDays: Math.round(quiet) });
        out.left++;
      });
    } else if (quiet >= GUEST.quietAskDays && !j.inv.quietAskedAt && j.inv.email) {
      await db.transaction(async (tx) => {
        await tx.update(guestInvites).set({ quietAskedAt: now }).where(eq(guestInvites.id, j.inv.id));
        await queue(tx, { audience: "partner", email: j.inv.email!, locale: j.inv.lang, name: j.inv.name.split(" ")[0], partnerId: j.inv.partnerId }, "guestQuiet", { title: j.title, link: roomLink(j.inv.roomId), days: GUEST.quietLeaveDays - GUEST.quietAskDays });
        out.asked++;
      });
    }
  }
  // a message after the question counts as "still interested": ask again next time it goes quiet
  await db.execute(sql`update guest_invites g set quiet_asked_at = null from rooms r where r.id = g.room_id and g.quiet_asked_at is not null and r.last_message_at > g.quiet_asked_at`);
  // guests with nothing open for 90 days: personal data goes
  const stale = await db
    .select({ id: partners.id })
    .from(partners)
    .where(and(eq(partners.status, "guest"), lt(partners.updatedAt, new Date(now.getTime() - GUEST.keepDays * DAY)), sql`not exists (select 1 from guest_sessions s where s.partner_id = ${partners.id} and s.last_seen_at > ${new Date(now.getTime() - GUEST.keepDays * DAY).toISOString()})`));
  for (const s of stale) if (await db.transaction((tx) => scrubGuest(tx, s.id))) out.scrubbed++;
  return out;
}

/* ───────────── Our team and the company ───────────── */

/** Chosen by the company but still without an account after 2 days: the deal waits for them (ops-watch). */
export async function chosenGuests(db: DbOrTx, now = new Date()) {
  return db
    .select({ partnerId: partners.id, name: partners.name, offerId: roomOffers.id, roomId: roomOffers.roomId })
    .from(roomOffers)
    .innerJoin(partners, eq(partners.id, roomOffers.partnerId))
    .innerJoin(rooms, eq(rooms.id, roomOffers.roomId))
    .where(and(eq(partners.status, "guest"), inArray(roomOffers.status, ["chosen", "ordered"]), lt(rooms.createdAt, new Date(now.getTime() - 2 * DAY)), eq(partners.demo, false), realOrg(rooms.orgId)));
}

/** Invitations of one room, for the company (its own only, with names it gave us) and our team (all). */
export async function invitesFor(db: DbOrTx, roomId: string, who: "customer" | "us") {
  const list = await db.select().from(guestInvites).where(and(eq(guestInvites.roomId, roomId), ne(guestInvites.status, "revoked"))).orderBy(desc(guestInvites.createdAt));
  const letters = await db.select({ id: roomMembers.id, alias: roomMembers.alias }).from(roomMembers).where(eq(roomMembers.roomId, roomId));
  return list
    .filter((i) => who === "us" || i.source === "company")
    .map((i) => ({ id: i.id, name: i.name, company: i.company, source: i.source, status: i.status, letter: letters.find((l) => l.id === i.memberId)?.alias ?? null, at: i.createdAt.toISOString() }));
}

/** Cockpit KPI: invitations, joined, said no, accounts made (30 days, real companies only). */
export async function guestKpi(db: DbOrTx, now = new Date()) {
  const [r] = await db
    .select({
      invited: sql<number>`count(*)::int`,
      joined: sql<number>`count(*) filter (where ${guestInvites.joinedAt} is not null)::int`,
      declined: sql<number>`count(*) filter (where ${guestInvites.status} = 'declined')::int`,
      accounts: sql<number>`count(distinct ${guestInvites.partnerId}) filter (where exists (select 1 from partners p where p.id = ${guestInvites.partnerId} and p.status in ('applied','active')))::int`,
    })
    .from(guestInvites)
    .where(and(eq(guestInvites.demo, false), gt(guestInvites.createdAt, new Date(now.getTime() - 30 * DAY))));
  return r;
}

/** Room emails to a guest open the guest door, never the partner login (which a guest does not have). */
export async function isGuest(db: DbOrTx, partnerId: string) {
  const [p] = await db.select({ status: partners.status }).from(partners).where(eq(partners.id, partnerId));
  return p?.status === "guest" || p?.status === "applied";
}


/* ───────────── Buyers the company's buyer finder found (sale rooms) ───────────── */

/*
 * The other direction (Javad 2026-12-25, after the guest entry for suppliers): the company SELLS, its buyer finder
 * found a likely buyer and our team approved the first contact. The company sends that message itself (LinkedIn,
 * phone; the system sends nothing here: the buyer-send switches stay as they are) with a private room link. The
 * buyer opens it, gives an address, types the code and talks with the company in a sale room: the company named (it
 * wrote first), our filter in the middle, translation both ways. The link is derived from the invitation (no token
 * stored in clear), so the company can copy it again any time; it is valid 30 days.
 */
const buyerToken = (inviteId: string) => createHmac("sha256", secret()).update(`buyer-link:${inviteId}`).digest("base64url").slice(0, 32);
const leadHash = (orgId: string, key: string) => createHmac("sha256", secret()).update(`buyer-lead:${orgId}:${key}`).digest("hex");
/** Leads whose first contact our team approved: only those get a room link. */
const LINKABLE = ["approved", "contacted", "replied", "meeting"];

export async function buyerRoomLink(db: Db, actor: Actor, orgId: string, leadId: string, now = new Date()) {
  const [lead] = await db.select().from(buyerLeads).where(and(eq(buyerLeads.id, leadId), eq(buyerLeads.orgId, orgId)));
  if (!lead) throw notFound("buyer");
  if (!LINKABLE.includes(lead.status)) throw new AppError(409, "not_approved", "our team approves the first contact before a room link");
  const [live] = await db.select().from(guestInvites).where(and(eq(guestInvites.buyerLeadId, lead.id), inArray(guestInvites.status, ["sent", "opened", "joined"]))).orderBy(desc(guestInvites.createdAt)).limit(1);
  if (live && (live.status === "joined" || live.expiresAt > now)) return { roomId: live.roomId, link: inviteLink(buyerToken(live.id)), status: live.status, inviteId: live.id };
  const hash = leadHash(orgId, lead.key);
  const [said] = await db.select({ id: guestInvites.id }).from(guestInvites).where(and(eq(guestInvites.emailHash, hash), eq(guestInvites.status, "declined"))).limit(1);
  if (said) throw new AppError(409, "declined_before", "this buyer said it is not interested");
  return db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
    const [profile] = await tx.select().from(buyerProfiles).where(eq(buyerProfiles.id, lead.profileId));
    const lang = guestLang(lead.message.lang ?? profile?.lang ?? "en");
    const demo = Boolean(org?.demo);
    let roomId = live?.roomId;
    if (!roomId) {
      const title = (profile?.sells[0] ?? org.name).slice(0, 160);
      // the company wrote first under its own name, so the buyer sees it (unlike a request room)
      const [r] = await tx.insert(rooms).values({ kind: "sale", orgId, title, customerCode: org.name }).returning();
      await tx.insert(roomMembers).values([
        { roomId: r.id, side: "customer", alias: org.name },
        { roomId: r.id, side: "us", alias: "Legend Partner" },
      ]);
      await systemLine(tx, r.id, { event: "sale_opened", buyer: lead.name }, "customer");
      roomId = r.id;
    }
    const [partner] = await tx
      .insert(partners)
      .values({ kind: "company", status: "guest", name: lead.name, email: `lead-${lead.id}-${randomBytes(4).toString("hex")}@guest.invalid`, country: lead.country, languages: [lang], skills: [], locale: lang, consentAt: now, demo })
      .returning();
    const id = randomUUID();
    const [inv] = await tx
      .insert(guestInvites)
      .values({ id, orgId, missionId: null, roomId, partnerId: partner.id, role: "buyer", buyerLeadId: lead.id, email: null, emailHash: hash, name: lead.contact.name ?? "", company: lead.name, lang, source: "buyer", sourceNote: lead.source, invitedBy: `${actor.type}:${actor.id}`, channel: "link", tokenHash: sha(buyerToken(id)), expiresAt: new Date(now.getTime() + GUEST.buyerLinkDays * DAY), demo, createdAt: now })
      .returning();
    await emit(tx, actor, "guest.invited", { type: "guest_invite", id: inv.id }, { roomId, orgId, source: "buyer", send: "link", leadId: lead.id, demo });
    await audit(tx, actor, "guest.invited", { type: "guest_invite", id: inv.id }, null, { roomId, source: "buyer", leadId: lead.id, lang });
    return { roomId, link: inviteLink(buyerToken(inv.id)), status: inv.status, inviteId: inv.id };
  });
}

/** The room links of a company's buyers, for its buyer list (link + whether the buyer joined). */
export async function buyerLinks(db: DbOrTx, orgId: string, now = new Date()) {
  const rows = await db.select().from(guestInvites).where(and(eq(guestInvites.orgId, orgId), eq(guestInvites.role, "buyer"), inArray(guestInvites.status, ["sent", "opened", "joined", "declined"]))).orderBy(desc(guestInvites.createdAt));
  const out: Record<string, { link: string | null; status: string; roomId: string }> = {};
  for (const r of rows) {
    if (!r.buyerLeadId || out[r.buyerLeadId]) continue;
    const open = r.status === "joined" || (r.status !== "declined" && r.expiresAt > now);
    out[r.buyerLeadId] = { link: open && r.status !== "joined" ? inviteLink(buyerToken(r.id)) : null, status: open ? r.status : r.status === "declined" ? "declined" : "expired", roomId: r.roomId };
  }
  return out;
}

/** The buyer's landing page: who writes (the company, named), what it offers, why they got it, what happens next. */
async function openBuyerInvite(db: Db, inv: Invite, now: Date) {
  const lang = guestLang(inv.lang);
  const [room] = await db.select().from(rooms).where(eq(rooms.id, inv.roomId));
  if (!room || room.status !== "open") return { state: "closed" as const, lang };
  const [org] = await db.select({ name: organizations.name, country: organizations.country }).from(organizations).where(eq(organizations.id, inv.orgId));
  const [lead] = inv.buyerLeadId ? await db.select().from(buyerLeads).where(eq(buyerLeads.id, inv.buyerLeadId)) : [];
  const [profile] = lead ? await db.select({ sells: buyerProfiles.sells }).from(buyerProfiles).where(eq(buyerProfiles.id, lead.profileId)) : [];
  if (inv.status === "sent") {
    await db.transaction(async (tx) => {
      await tx.update(guestInvites).set({ status: "opened", openedAt: now }).where(and(eq(guestInvites.id, inv.id), eq(guestInvites.status, "sent")));
      await audit(tx, { type: "system", id: "guest" }, "guest.opened", { type: "guest_invite", id: inv.id }, null, null);
    });
  }
  const c = guestCopy(lang);
  return {
    state: "open" as const,
    role: "buyer" as const,
    seller: org?.name ?? room.customerCode,
    lang,
    name: inv.name,
    company: inv.company,
    title: room.title,
    need: (profile?.sells ?? []).join("\n") || room.title,
    byDate: null as string | null,
    customerCode: org?.name ?? room.customerCode,
    country: org?.country ?? null,
    source: c.sourceBuyer.replace("{seller}", org?.name ?? ""),
    expiresAt: inv.expiresAt.toISOString(),
    codeSent: Boolean(inv.codeSentAt && inv.codeExpiresAt && inv.codeExpiresAt > now),
    email: inv.email ? maskEmail(inv.email) : "",
    askEmail: !inv.email,
  };
}
