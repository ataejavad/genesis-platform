import { createHash } from "node:crypto";
import { and, desc, eq, gt, inArray, isNotNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { complaints, invoices, jobs, marketplaceListings, milestones, organizations, partners, roomMembers, roomNdas, rooms, trustChecks, trustProfiles } from "@/db/schema";
import { NDA_VERSION, TRUST, levelOf, ndaText, type TrustKind, type TrustLevel } from "@/config/trust";
import { companyRegistryFromEnv, type CompanyRegistry } from "@/providers/company-registry";
import { type Actor, actorRef } from "./actor";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { realOrg, realPartner } from "./demo";
import { putFile } from "./files";
import { checkVat, splitVat } from "./vies";
import { systemLine } from "./rooms";

/*
 * Trust hub (Javad 2026-12-17): we stand between two companies that want to work together, so each can trust the
 * other without knowing it yet.
 *
 *   1 WHO IS IT?        checks: VAT (EU VIES, automatic), register (GLEIF LEI automatic, or an uploaded extract that
 *                       our team reads), insurance and DURC (uploaded, our team reads) → level none | basic | verified
 *   2 HOW DID IT WORK?  score 0–100 from real work with us: milestones on time, ratings, complaints, payments on time
 *   5 STAYS BETWEEN US  a mutual NDA per room (one click each side); files marked confidential open only after it
 *
 * Shown: in rooms next to the other side (level + score, never a name), on the public Persona and in the Persona
 * Marketplace when the company chose to show it, and to outside AI agents (MCP verify_company, GET /api/v1/trust).
 * Suppliers stay white-label: their badge shows only inside rooms, never in public or to agents.
 * Wording rule: the badge says what we checked and when. Never "guaranteed" (no insurance behind it yet).
 */

export type Subject = { orgId: string; partnerId?: undefined } | { partnerId: string; orgId?: undefined };
const DAY = 864e5;
const subjectOf = (s: Subject) => (s.orgId ? { type: "organization", id: s.orgId } : { type: "partner", id: s.partnerId! });
const whereChecks = (s: Subject) => (s.orgId ? eq(trustChecks.orgId, s.orgId) : eq(trustChecks.partnerId, s.partnerId!));
const whereProfile = (s: Subject) => (s.orgId ? eq(trustProfiles.orgId, s.orgId) : eq(trustProfiles.partnerId, s.partnerId!));
const cols = (s: Subject) => (s.orgId ? { orgId: s.orgId } : { partnerId: s.partnerId! });

async function nameOf(db: DbOrTx, s: Subject) {
  if (s.orgId) return (await db.select({ n: organizations.name }).from(organizations).where(eq(organizations.id, s.orgId)))[0]?.n ?? "?";
  return (await db.select({ n: partners.name }).from(partners).where(eq(partners.id, s.partnerId!)))[0]?.n ?? "?";
}

/* ───────────── 1. Checks ───────────── */

export const vatInput = z.object({ vat: z.string().trim().min(4).max(30), country: z.string().trim().length(2).nullable().optional() });

/** VAT number in EU VIES. The answer (valid or not) is stored; VIES down = nothing stored, try again later. */
export async function verifyVat(db: Db, actor: Actor, s: Subject, input: z.input<typeof vatInput>, fetchImpl: typeof fetch = fetch, now = new Date()) {
  const v = vatInput.parse(input);
  const split = splitVat(v.vat, v.country ?? null);
  if (!split) throw new AppError(400, "not_eu_vat", "not an EU VAT number");
  const r = await checkVat(v.vat, v.country ?? null, fetchImpl);
  if (!r) throw new AppError(503, "vies_down", "the EU VAT service does not answer now");
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(trustChecks)
      .values({ ...cols(s), kind: "vat", status: r.valid ? "ok" : "failed", source: "vies", ref: `${split.cc}${split.number}`, evidence: { name: r.name, country: split.cc }, checkedAt: now, checkedBy: "vies", expiresAt: r.valid ? new Date(now.getTime() + TRUST.validDays.vat * DAY) : null, createdBy: actorRef(actor) })
      .returning();
    await emit(tx, actor, "trust.checked", { type: "trust_check", id: row.id }, { kind: "vat", status: row.status, company: await nameOf(tx, s), ...subjectRef(s) });
    await audit(tx, actor, "trust.checked", subjectOf(s), null, { kind: "vat", status: row.status, ref: row.ref });
    await refreshProfile(tx, actor, s, now);
    return row;
  });
}

export const leiInput = z.object({ lei: z.string().trim().min(20).max(24) });
const LEI_OK = ["ISSUED", "PENDING_TRANSFER", "PENDING_ARCHIVAL"];

/** Business register through the LEI (GLEIF): active company + issued LEI = register ok. */
export async function verifyLei(db: Db, actor: Actor, s: Subject, input: z.input<typeof leiInput>, registry: CompanyRegistry = companyRegistryFromEnv(), now = new Date()) {
  const { lei } = leiInput.parse(input);
  const rec = await registry.byLei(lei);
  if (!rec) throw new AppError(404, "lei_not_found", "no LEI record found");
  const ok = rec.entityStatus === "ACTIVE" && LEI_OK.includes(rec.registrationStatus);
  return db.transaction(async (tx) => {
    const until = rec.nextRenewal && rec.nextRenewal > now ? rec.nextRenewal : new Date(now.getTime() + TRUST.validDays.register * DAY);
    const [row] = await tx
      .insert(trustChecks)
      .values({ ...cols(s), kind: "register", status: ok ? "ok" : "failed", source: registry.provider, ref: rec.lei, evidence: { legalName: rec.legalName, country: rec.country, registeredAs: rec.registeredAs, entityStatus: rec.entityStatus, registrationStatus: rec.registrationStatus }, checkedAt: now, checkedBy: registry.provider, expiresAt: ok ? until : null, createdBy: actorRef(actor) })
      .returning();
    await emit(tx, actor, "trust.checked", { type: "trust_check", id: row.id }, { kind: "register", status: row.status, company: await nameOf(tx, s), ...subjectRef(s) });
    await audit(tx, actor, "trust.checked", subjectOf(s), null, { kind: "register", status: row.status, ref: row.ref });
    await refreshProfile(tx, actor, s, now);
    return row;
  });
}

export const docKinds = z.enum(["register", "insurance", "durc"]);

/** The company uploads a document (register extract, insurance certificate, DURC); our team reads it within a working day. */
export async function submitDocument(db: Db, actor: Actor, s: Subject, kind: string, file: { name: string; type: string; bytes: Uint8Array }, statedExpiry?: string | null) {
  const k = docKinds.parse(kind);
  if (!file.bytes.byteLength) throw new AppError(400, "empty", "empty file");
  if (file.bytes.byteLength > TRUST.fileMax) throw new AppError(413, "too_large", "file over 8 MB");
  const name = file.name.replace(/[\\/\r\n"]/g, "_").slice(0, 160) || "document";
  const key = await putFile(file.bytes);
  const expiry = statedExpiry ? new Date(statedExpiry) : null;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(trustChecks)
      .values({ ...cols(s), kind: k, status: "pending", source: "document", evidence: { file: { key, name, type: file.type || "application/octet-stream", size: file.bytes.byteLength }, statedExpiry: expiry && !Number.isNaN(expiry.getTime()) ? expiry.toISOString() : null }, createdBy: actorRef(actor) })
      .returning();
    await emit(tx, actor, "trust.document_submitted", { type: "trust_check", id: row.id }, { kind: k, company: await nameOf(tx, s), ...subjectRef(s) });
    await audit(tx, actor, "trust.document_submitted", subjectOf(s), null, { kind: k, name, size: file.bytes.byteLength });
    return row;
  });
}

export const reviewInput = z.object({ ok: z.boolean(), expiresAt: z.coerce.date().nullable().optional(), note: z.string().trim().max(500).optional() });

/** Our team decides on an uploaded document: ok (with its expiry date) or not, with a note the company sees. */
export async function reviewDocument(db: Db, actor: Actor, checkId: string, input: z.input<typeof reviewInput>, now = new Date()) {
  const v = reviewInput.parse(input);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(trustChecks).where(eq(trustChecks.id, checkId));
    if (!c) throw notFound("check");
    if (c.status !== "pending") throw new AppError(409, "decided", "already decided");
    const kind = c.kind as TrustKind;
    const stated = typeof c.evidence.statedExpiry === "string" ? new Date(c.evidence.statedExpiry) : null;
    const expiresAt = v.ok ? (v.expiresAt ?? (stated && stated > now ? stated : new Date(now.getTime() + TRUST.validDays[kind] * DAY))) : null;
    if (v.ok && expiresAt && expiresAt <= now) throw new AppError(400, "expired", "this document has already expired");
    const [row] = await tx.update(trustChecks).set({ status: v.ok ? "ok" : "failed", expiresAt, checkedAt: now, checkedBy: actorRef(actor), note: v.note ?? null }).where(eq(trustChecks.id, checkId)).returning();
    const s: Subject = c.orgId ? { orgId: c.orgId } : { partnerId: c.partnerId! };
    await emit(tx, actor, "trust.document_reviewed", { type: "trust_check", id: row.id }, { kind, ok: v.ok, note: v.note ?? null, company: await nameOf(tx, s), ...subjectRef(s) });
    await audit(tx, actor, "trust.document_reviewed", subjectOf(s), { status: "pending" }, { status: row.status, expiresAt: expiresAt?.toISOString() ?? null });
    await refreshProfile(tx, actor, s, now);
    return row;
  });
}

const subjectRef = (s: Subject) => (s.orgId ? { orgId: s.orgId } : { partnerId: s.partnerId });

/** The newest decided check per kind (a pending upload does not hide an older valid one). */
export async function currentChecks(db: DbOrTx, s: Subject, now = new Date()) {
  const rows = await db.select().from(trustChecks).where(whereChecks(s)).orderBy(desc(trustChecks.createdAt));
  const out: Partial<Record<TrustKind, typeof trustChecks.$inferSelect & { valid: boolean }>> = {};
  for (const r of rows) {
    if (r.status === "pending") continue;
    const k = r.kind as TrustKind;
    if (!out[k]) out[k] = { ...r, valid: r.status === "ok" && (!r.expiresAt || r.expiresAt > now) };
  }
  return { latest: out, pending: rows.filter((r) => r.status === "pending"), all: rows };
}

/* ───────────── 2. Score from real work ───────────── */

type Part = { key: string; value: number; n: number };

/** Parts of the score: a supplier is judged on delivery, a company on paying and answering on time. */
export async function scoreParts(db: DbOrTx, s: Subject, now = new Date()): Promise<Part[]> {
  const parts: Part[] = [];
  if (s.partnerId) {
    const ms = await db
      .select({ id: milestones.id, projectId: milestones.projectId, dueAt: milestones.dueAt, readyAt: milestones.readyAt, rating: milestones.rating })
      .from(milestones)
      .where(sql`exists (select 1 from jobs j where j.milestone_id = ${milestones.id} and j.partner_id = ${s.partnerId} and j.role = 'work')`);
    const timed = ms.filter((m) => m.dueAt && (m.readyAt || m.dueAt < now));
    if (timed.length) parts.push({ key: "onTime", value: Math.round((100 * timed.filter((m) => m.readyAt && m.readyAt <= m.dueAt!).length) / timed.length), n: timed.length });
    const rated = ms.filter((m) => m.rating != null);
    if (rated.length) parts.push({ key: "rating", value: Math.round(((rated.reduce((a, m) => a + m.rating!, 0) / rated.length - 1) / 4) * 100), n: rated.length });
    const projects = [...new Set((await db.select({ p: jobs.projectId }).from(jobs).where(and(eq(jobs.partnerId, s.partnerId), isNotNull(jobs.projectId)))).map((r) => r.p!))];
    if (projects.length) {
      const c = (await db.select({ projectId: complaints.projectId }).from(complaints).where(inArray(complaints.projectId, projects))).length;
      parts.push({ key: "complaints", value: Math.round(100 * Math.max(0, 1 - c / projects.length)), n: projects.length });
    }
  } else {
    const inv = await db.select({ dueAt: invoices.dueAt, paidAt: invoices.paidAt, status: invoices.status }).from(invoices).where(and(eq(invoices.orgId, s.orgId!), or(isNotNull(invoices.paidAt), lt(invoices.dueAt, now))));
    const due = inv.filter((i) => i.status !== "cancelled");
    if (due.length) parts.push({ key: "payments", value: Math.round((100 * due.filter((i) => i.paidAt && i.paidAt.getTime() <= i.dueAt.getTime() + DAY).length) / due.length), n: due.length });
    const answered = await db.select({ by: milestones.acceptedBy }).from(milestones).where(and(eq(milestones.orgId, s.orgId!), isNotNull(milestones.acceptedAt)));
    if (answered.length) parts.push({ key: "onTime", value: Math.round((100 * answered.filter((m) => m.by !== "auto").length) / answered.length), n: answered.length });
  }
  return parts;
}

export function scoreOf(parts: Part[]) {
  const n = parts.reduce((a, p) => a + p.n, 0);
  if (n < TRUST.minEvents) return null;
  const w = parts.reduce((a, p) => a + (TRUST.weights[p.key] ?? 0), 0);
  return w ? Math.round(parts.reduce((a, p) => a + p.value * (TRUST.weights[p.key] ?? 0), 0) / w) : null;
}

/** Recomputes level and score; a level change is an event (the company sees it, our team gets a line). */
export async function refreshProfile(tx: DbOrTx, actor: Actor, s: Subject, now = new Date()) {
  const { latest } = await currentChecks(tx, s, now);
  const ok = new Set((Object.keys(latest) as TrustKind[]).filter((k) => latest[k]!.valid));
  const level = levelOf(ok);
  const parts = await scoreParts(tx, s, now);
  const score = scoreOf(parts);
  const [before] = await tx.select().from(trustProfiles).where(whereProfile(s));
  const changed = (before?.level ?? "none") !== level;
  const values = { level, score, parts, refreshedAt: now, ...(changed ? { levelSince: level === "none" ? null : now } : {}) };
  const [row] = before
    ? await tx.update(trustProfiles).set(values).where(eq(trustProfiles.id, before.id)).returning()
    : await tx.insert(trustProfiles).values({ ...cols(s), ...values, levelSince: level === "none" ? null : now }).returning();
  if (changed) {
    await emit(tx, actor, "trust.level_changed", { type: "trust_profile", id: row.id }, { from: before?.level ?? "none", to: level, company: await nameOf(tx, s), ...subjectRef(s) });
    await audit(tx, actor, "trust.level_changed", subjectOf(s), { level: before?.level ?? "none" }, { level });
  }
  return row;
}

/**
 * Nightly: checks past their date expire, VAT and LEI are asked again before they lapse, every profile is
 * recomputed (new milestones, ratings, invoices). Runs from the orchestrator (job trust.refresh).
 */
export async function trustRefresh(db: Db, now = new Date(), deps: { fetchImpl?: typeof fetch; registry?: CompanyRegistry } = {}) {
  const actor: Actor = { type: "system", id: "trust" };
  const expired = await db.update(trustChecks).set({ status: "expired" }).where(and(eq(trustChecks.status, "ok"), lt(trustChecks.expiresAt, now))).returning({ id: trustChecks.id });
  let rechecked = 0;
  const soon = new Date(now.getTime() + TRUST.recheckDays * DAY);
  const due = await db.select().from(trustChecks).where(and(eq(trustChecks.status, "ok"), inArray(trustChecks.source, ["vies", "gleif"]), lt(trustChecks.expiresAt, soon)));
  for (const c of due) {
    const s: Subject = c.orgId ? { orgId: c.orgId } : { partnerId: c.partnerId! };
    // only the newest check of a kind is asked again
    const { latest } = await currentChecks(db, s, now);
    if (latest[c.kind as TrustKind]?.id !== c.id || !c.ref) continue;
    try {
      if (c.source === "vies") await verifyVat(db, actor, s, { vat: c.ref }, deps.fetchImpl, now);
      else await verifyLei(db, actor, s, { lei: c.ref }, deps.registry, now);
      rechecked++;
    } catch {
      // the service does not answer: tried again tomorrow, the check runs out on its own date
    }
  }
  const subjects = new Map<string, Subject>();
  for (const r of await db.select({ o: trustProfiles.orgId, p: trustProfiles.partnerId }).from(trustProfiles)) subjects.set(r.o ? `o:${r.o}` : `p:${r.p}`, r.o ? { orgId: r.o } : { partnerId: r.p! });
  for (const r of await db.selectDistinct({ o: trustChecks.orgId, p: trustChecks.partnerId }).from(trustChecks)) subjects.set(r.o ? `o:${r.o}` : `p:${r.p}`, r.o ? { orgId: r.o } : { partnerId: r.p! });
  for (const r of await db.select({ id: partners.id }).from(partners).where(eq(partners.status, "active"))) subjects.set(`p:${r.id}`, { partnerId: r.id });
  for (const r of await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.kind, "customer"))) subjects.set(`o:${r.id}`, { orgId: r.id });
  for (const s of subjects.values()) await db.transaction((tx) => refreshProfile(tx, actor, s, now));
  return { expired: expired.length, rechecked, profiles: subjects.size };
}

/* ───────────── What each side sees ───────────── */

export type Badge = { level: TrustLevel; score: number | null; since: string | null };
const badge = (p: typeof trustProfiles.$inferSelect | undefined): Badge => ({ level: (p?.level ?? "none") as TrustLevel, score: p?.score ?? null, since: p?.levelSince?.toISOString() ?? null });

/** Badges for rooms and lists, keyed "org:<id>" / "partner:<id>". */
export async function badges(db: DbOrTx, who: { orgIds?: string[]; partnerIds?: string[] }) {
  const out = new Map<string, Badge>();
  const o = [...new Set(who.orgIds ?? [])];
  const p = [...new Set(who.partnerIds ?? [])];
  if (o.length) for (const r of await db.select().from(trustProfiles).where(inArray(trustProfiles.orgId, o))) out.set(`org:${r.orgId}`, badge(r));
  if (p.length) for (const r of await db.select().from(trustProfiles).where(inArray(trustProfiles.partnerId, p))) out.set(`partner:${r.partnerId}`, badge(r));
  for (const id of o) if (!out.has(`org:${id}`)) out.set(`org:${id}`, badge(undefined));
  for (const id of p) if (!out.has(`partner:${id}`)) out.set(`partner:${id}`, badge(undefined));
  return out;
}

/** The company's (or supplier's) own trust page: level, score with its parts, each check, what is missing. */
export async function trustPage(db: DbOrTx, s: Subject, now = new Date()) {
  const [p] = await db.select().from(trustProfiles).where(whereProfile(s));
  const { latest, pending } = await currentChecks(db, s, now);
  const parts = p?.parts ?? (await scoreParts(db, s, now));
  const kinds = TRUST.kinds.map((k) => {
    const c = latest[k];
    const waiting = pending.find((x) => x.kind === k);
    const expiring = Boolean(c?.valid && c.expiresAt && c.expiresAt.getTime() - now.getTime() < TRUST.expiringDays * DAY);
    return {
      kind: k,
      state: waiting ? "pending" : !c ? "missing" : c.valid ? (expiring ? "expiring" : "ok") : c.status === "failed" ? "failed" : "expired",
      source: c?.source ?? null,
      checkedAt: c?.checkedAt?.toISOString() ?? null,
      expiresAt: c?.expiresAt?.toISOString() ?? null,
      // what the source said (the company's own data, shown to itself only)
      found: c ? (c.kind === "vat" ? (c.evidence.name as string | null) ?? c.ref : c.kind === "register" && c.source !== "document" ? `${c.evidence.legalName ?? ""} · LEI ${c.ref}` : null) : null,
      note: c?.note ?? null,
    };
  });
  return { level: (p?.level ?? "none") as TrustLevel, since: p?.levelSince?.toISOString() ?? null, score: p?.score ?? scoreOf(parts), parts, public: p?.public ?? true, kinds, minEvents: TRUST.minEvents };
}

export async function setTrustPublic(db: Db, actor: Actor, s: Subject, on: boolean) {
  return db.transaction(async (tx) => {
    const p = await refreshProfile(tx, actor, s);
    await tx.update(trustProfiles).set({ public: on }).where(eq(trustProfiles.id, p.id));
    await audit(tx, actor, "trust.public", subjectOf(s), { public: p.public }, { public: on });
  });
}

/** For our team: uploads to read, every profile with its level. */
export async function trustBoard(db: DbOrTx) {
  const pending = await db
    .select({ c: trustChecks, org: organizations.name, partner: partners.name })
    .from(trustChecks)
    .leftJoin(organizations, eq(organizations.id, trustChecks.orgId))
    .leftJoin(partners, eq(partners.id, trustChecks.partnerId))
    .where(eq(trustChecks.status, "pending"))
    .orderBy(trustChecks.createdAt);
  const profiles = await db
    .select({ p: trustProfiles, org: organizations.name, partner: partners.name })
    .from(trustProfiles)
    .leftJoin(organizations, eq(organizations.id, trustProfiles.orgId))
    .leftJoin(partners, eq(partners.id, trustProfiles.partnerId))
    .orderBy(desc(trustProfiles.level), desc(trustProfiles.score));
  return {
    pending: pending.map(({ c, org, partner }) => ({ id: c.id, kind: c.kind, who: org ?? partner ?? "?", side: c.orgId ? "company" : "supplier", file: (c.evidence.file as { name: string; size: number } | undefined) ?? null, statedExpiry: (c.evidence.statedExpiry as string | null) ?? null, at: c.createdAt.toISOString() })),
    profiles: profiles.map(({ p, org, partner }) => ({ id: p.id, who: org ?? partner ?? "?", side: p.orgId ? "company" : "supplier", level: p.level, score: p.score, parts: p.parts, public: p.public, since: p.levelSince?.toISOString() ?? null })),
  };
}

/** The uploaded file of a check, for our team (cockpit) and the company itself. */
export async function checkFile(db: DbOrTx, checkId: string, who: Subject | "us") {
  const [c] = await db.select().from(trustChecks).where(eq(trustChecks.id, checkId));
  const f = c?.evidence.file as { key: string; name: string; type: string } | undefined;
  if (!c || !f) throw notFound("file");
  if (who !== "us" && !(who.orgId ? c.orgId === who.orgId : c.partnerId === who.partnerId)) throw notFound("file");
  return f;
}

/* ───────────── Watchers (process map) ───────────── */

/** Uploads our team has not read within a working day (promise to the company). */
export async function staleReviews(db: DbOrTx, now = new Date()) {
  return db
    .select({ id: trustChecks.id, kind: trustChecks.kind, at: trustChecks.createdAt, org: organizations.name, partner: partners.name })
    .from(trustChecks)
    .leftJoin(organizations, eq(organizations.id, trustChecks.orgId))
    .leftJoin(partners, eq(partners.id, trustChecks.partnerId))
    .where(and(eq(trustChecks.status, "pending"), lt(trustChecks.createdAt, new Date(now.getTime() - TRUST.reviewHours * 36e5)), realOrg(trustChecks.orgId), realPartner(trustChecks.partnerId)));
}

/** Uploaded documents that run out within TRUST.expiringDays and have no newer upload: the company must send a new one. */
export async function expiringDocuments(db: DbOrTx, now = new Date()) {
  const rows = await db
    .select({ c: trustChecks, org: organizations.name, partner: partners.name })
    .from(trustChecks)
    .leftJoin(organizations, eq(organizations.id, trustChecks.orgId))
    .leftJoin(partners, eq(partners.id, trustChecks.partnerId))
    .where(and(eq(trustChecks.status, "ok"), eq(trustChecks.source, "document"), lt(trustChecks.expiresAt, new Date(now.getTime() + TRUST.expiringDays * DAY)), realOrg(trustChecks.orgId), realPartner(trustChecks.partnerId)));
  const out: { id: string; kind: string; who: string; expiresAt: Date }[] = [];
  for (const { c, org, partner } of rows) {
    const s: Subject = c.orgId ? { orgId: c.orgId } : { partnerId: c.partnerId! };
    const newer = (await db.select({ id: trustChecks.id }).from(trustChecks).where(and(whereChecks(s), eq(trustChecks.kind, c.kind), ne(trustChecks.id, c.id), gt(trustChecks.createdAt, c.createdAt)))).length;
    if (!newer) out.push({ id: c.id, kind: c.kind, who: org ?? partner ?? "?", expiresAt: c.expiresAt! });
  }
  return out;
}

/* ───────────── For outside AI agents (MCP + API) ───────────── */

/**
 * "Is this company who it says it is?" by its Persona Marketplace id or its VAT number. Only companies (never our
 * white-label suppliers) that chose to show their badge; we say what we checked and when, never the documents.
 */
export async function verifyCompany(db: DbOrTx, q: { persona?: string | null; vat?: string | null }, now = new Date()) {
  let orgId: string | null = null;
  if (q.persona) {
    const [l] = await db.select({ orgId: marketplaceListings.orgId }).from(marketplaceListings).where(and(eq(marketplaceListings.slug, q.persona), eq(marketplaceListings.status, "live")));
    orgId = l?.orgId ?? null;
  } else if (q.vat) {
    const s = splitVat(q.vat, null);
    if (!s) throw new AppError(400, "not_eu_vat", "give an EU VAT number with its country prefix, e.g. IT01234567890");
    const [c] = await db.select({ orgId: trustChecks.orgId }).from(trustChecks).where(and(eq(trustChecks.ref, `${s.cc}${s.number}`), eq(trustChecks.kind, "vat"), eq(trustChecks.status, "ok"), isNotNull(trustChecks.orgId))).orderBy(desc(trustChecks.createdAt)).limit(1);
    orgId = c?.orgId ?? null;
  } else throw new AppError(400, "invalid", "give persona or vat");
  const unknown = { known: false, note: "Not verified by Legend Partner (unknown to us, or the company did not make its badge public). This says nothing bad about the company." };
  if (!orgId) return unknown;
  const [p] = await db.select().from(trustProfiles).where(eq(trustProfiles.orgId, orgId));
  if (!p?.public) return unknown;
  const { latest } = await currentChecks(db, { orgId }, now);
  const [org] = await db.select({ name: organizations.name, country: organizations.country }).from(organizations).where(eq(organizations.id, orgId));
  return {
    known: true,
    company: org?.name ?? null,
    country: org?.country ?? null,
    level: p.level,
    levelSince: p.levelSince?.toISOString() ?? null,
    checks: TRUST.kinds.flatMap((k) => (latest[k]?.valid ? [{ kind: k, source: latest[k]!.source, checkedAt: latest[k]!.checkedAt?.toISOString() ?? null, validUntil: latest[k]!.expiresAt?.toISOString() ?? null }] : [])),
    score: p.score,
    scoreBasis: p.parts.map((x) => ({ part: x.key, value: x.value, events: x.n })),
    note: "Level and score say what Legend Partner checked and saw in work through us, and when. They are not a guarantee.",
  };
}

/* ───────────── 5. NDA per room ───────────── */

export const ndaSignInput = z.object({ name: z.string().trim().min(3).max(120), agree: z.literal(true), lang: z.string().max(5).default("en") });
export const ndaHash = (lang: string) => createHash("sha256").update(`${NDA_VERSION}\n${ndaText(lang).title}\n${ndaText(lang).body}`).digest("hex");

type RoomViewer = { side: "customer"; orgId: string } | { side: "partner"; partnerId: string } | { side: "us" };

/**
 * One click per side: the customer signs for every supplier in the room (one NDA each), a supplier signs its own.
 * The first signature asks the other side; when both signed, confidential files between them open.
 */
export async function signNda(db: Db, actor: Actor, roomId: string, v: RoomViewer, input: z.input<typeof ndaSignInput>, meta: { ip?: string | null; ua?: string | null } = {}, now = new Date()) {
  const val = ndaSignInput.parse(input);
  if (v.side === "us") throw new AppError(403, "forbidden", "only the two companies sign");
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId));
    if (!room || (v.side === "customer" && room.orgId !== v.orgId)) throw notFound("room");
    if (room.status !== "open") throw new AppError(409, "room_closed", "this room is closed");
    const members = await tx.select().from(roomMembers).where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.side, "partner")));
    const suppliers = members.filter((m) => m.partnerId && m.status !== "left" && (v.side === "customer" || m.partnerId === v.partnerId));
    if (!suppliers.length) throw new AppError(v.side === "partner" ? 404 : 409, v.side === "partner" ? "not_found" : "no_supplier", "no supplier in this room yet");
    const hash = ndaHash(val.lang);
    const sig = { name: val.name, at: now.toISOString(), ip: meta.ip ?? null, ua: meta.ua ?? null, hash, lang: val.lang };
    const customerMember = (await tx.select().from(roomMembers).where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.side, "customer"))))[0];
    const out: (typeof roomNdas.$inferSelect)[] = [];
    for (const m of suppliers) {
      const [cur] = await tx.select().from(roomNdas).where(and(eq(roomNdas.roomId, roomId), eq(roomNdas.partnerId, m.partnerId!)));
      if (cur?.status === "active" || (cur && (v.side === "customer" ? cur.customerSignedAt : cur.partnerSignedAt))) {
        if (cur) out.push(cur);
        continue;
      }
      const mine = v.side === "customer" ? { customerSigner: val.name, customerSignedAt: now } : { partnerSigner: val.name, partnerSignedAt: now };
      const evidence = { ...(cur?.evidence ?? {}), [v.side]: sig };
      const [row] = cur
        ? await tx.update(roomNdas).set({ ...mine, evidence }).where(eq(roomNdas.id, cur.id)).returning()
        : await tx.insert(roomNdas).values({ roomId, orgId: room.orgId, partnerId: m.partnerId!, templateVersion: NDA_VERSION, textHash: hash, proposedBy: v.side, ...mine, evidence }).returning();
      const both = row.customerSignedAt && row.partnerSignedAt;
      const final = both ? (await tx.update(roomNdas).set({ status: "active" }).where(eq(roomNdas.id, row.id)).returning())[0] : row;
      out.push(final);
      await emit(tx, actor, both ? "room.nda_active" : "room.nda_signed", { type: "room_nda", id: row.id }, { roomId, side: v.side, title: room.title, partnerId: m.partnerId });
      await audit(tx, actor, "room.nda_signed", { type: "room_nda", id: row.id }, null, { side: v.side, hash, version: NDA_VERSION, both: Boolean(both) });
      // the customer's line names the supplier's letter; the supplier gets its own line (others never see it)
      if (both) {
        await systemLine(tx, roomId, { event: "nda_active", letter: m.alias }, "customer");
        await systemLine(tx, roomId, { event: "nda_active" }, "partner", m.id);
      } else if (v.side === "customer") await systemLine(tx, roomId, { event: "nda_asked_partner" }, "partner", m.id);
      else if (customerMember) await systemLine(tx, roomId, { event: "nda_asked_customer", letter: m.alias }, "customer");
    }
    return out;
  });
}

/** NDA state for one viewer: per supplier for the customer and our team, its own for a supplier. */
export async function ndaState(db: DbOrTx, roomId: string, v: RoomViewer) {
  const rows = await db.select().from(roomNdas).where(eq(roomNdas.roomId, roomId));
  const mine = v.side === "partner" ? rows.filter((r) => r.partnerId === v.partnerId) : rows;
  return mine.map((r) => ({ partnerId: r.partnerId, status: r.status, customerSigned: Boolean(r.customerSignedAt), partnerSigned: Boolean(r.partnerSignedAt), at: (r.partnerSignedAt && r.customerSignedAt ? new Date(Math.max(r.partnerSignedAt.getTime(), r.customerSignedAt.getTime())) : r.createdAt).toISOString() }));
}

/** Partners with an active NDA in this room (confidential files open between the company and them). */
export async function activeNdaPartners(db: DbOrTx, roomId: string) {
  return new Set((await db.select({ p: roomNdas.partnerId }).from(roomNdas).where(and(eq(roomNdas.roomId, roomId), eq(roomNdas.status, "active")))).map((r) => r.p));
}

export type PublicBadge = { level: "basic" | "verified"; since: string | null; checks: TrustKind[]; score: number | null };

/** Badges for the public Persona and the Marketplace: only companies that chose to show theirs, level basic or up. */
export async function publicBadges(db: DbOrTx, orgIds: string[], now = new Date()) {
  const out = new Map<string, PublicBadge>();
  const ids = [...new Set(orgIds)];
  if (!ids.length) return out;
  const profiles = await db.select().from(trustProfiles).where(and(inArray(trustProfiles.orgId, ids), eq(trustProfiles.public, true), inArray(trustProfiles.level, ["basic", "verified"])));
  for (const p of profiles) {
    const { latest } = await currentChecks(db, { orgId: p.orgId! }, now);
    out.set(p.orgId!, { level: p.level as "basic" | "verified", since: p.levelSince?.toISOString() ?? null, checks: TRUST.kinds.filter((k) => latest[k]?.valid), score: p.score });
  }
  return out;
}
