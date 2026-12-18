import { createHash, randomBytes } from "node:crypto";
import { and, count, desc, eq, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { AREAS, areaName } from "@/config/persona-modules";
import { DOC_KEYS, docLabel, FIELD_KEYS, fieldLabel, PROFILE_FIELDS, SHARE_DAYS, sharingCopy } from "@/config/sharing-copy";
import type { Db, DbOrTx } from "@/db";
import { accessGrants, accessLog, organizations, personaFacts, platforms, workspaceFiles } from "@/db/schema";
import type { Actor } from "./actor";
import { actorRef } from "./actor";
import { realOrg } from "./demo";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { getFile } from "./files";
import { ourName, queue } from "./notify";
import { bump, ensurePersona } from "./persona";

/*
 * One profile, shared with consent (Javad 2026-12-17, step 1; corrected 21:23: "not form filling: the customer gives
 * the finance firm access to the part of its data it needs, from our platform, without sending files or making an
 * account there").
 *  - The company keeps its details once in its Persona: profile fields (persona_facts kind "identity", area profile)
 *    and documents with their "valid until" date (kind "document", area contracts → the 30-day renewal reminder).
 *  - A GRANT = the company's yes: provider + scope (profile fields, document kinds, its own workspace files, Persona
 *    areas) + purpose + end date. Details about a person are never pre-ticked.
 *  - The provider reads it through one private link: a page for people (/share/<token>), JSON for its software or AI
 *    agent (/api/v1/share/<token>), files one by one. Read-only. Only the token's hash is stored.
 *  - Every opening is logged (no IP addresses) and shown to the company; the first opening is emailed to it.
 *    It can stop access at any moment or replace the link; access ends by itself on the end date.
 *  - Each provider becomes a private Persona fact (deals › platform): the company's Persona knows whom it works with.
 *    Never sold, never shown to another company (EU Data Governance Act: we act as the company's own assistant, not
 *    as a neutral data marketplace; a lawyer checks before providers pull data at scale, step 2).
 */

export const PLATFORM_KINDS = ["finance", "bank", "insurance", "consultant", "software", "buyer_portal", "tender", "directory", "marketplace", "public_admin", "other"] as const;
/** Persona areas a company can share (people stays out: person data goes field by field). */
export const SHARE_AREAS: string[] = AREAS.filter((a) => a.id !== "people").map((a) => a.id);
const SKIP_KINDS = new Set(["identity", "document", "platform"]);

/** Chat words: "give X access to my data / share my data with X" in four languages. */
export const SHARE_RULE = /(give|grant)\b.{0,30}\baccess|share (my |our )?(data|details|information|profile|accounts?)|data sharing|who (can )?see(s)? (my|our) data|(dare|dai|concedere) (l.)?accesso|condivid\w* (i )?(miei |nostri )?(dati|conti|profilo)|zugriff (geben|erteilen|gewähren|gewahren)|daten (teilen|freigeben)|(دسترسی|اجازه).{0,20}(بده|بدهم|بدم|دادن)|(اشتراک|به اشتراک).{0,15}(داده|اطلاعات)|داده.{0,10}(اشتراک)/;

const DAY = 864e5;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const shareUrl = (token: string) => `${appUrl()}/share/${token}`;
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "provider";
const https = z.preprocess((v) => (v === "" || v == null ? undefined : /^[a-z][a-z0-9+.-]*:/i.test(String(v).trim()) ? String(v).trim().replace(/^http:/i, "https:") : `https://${String(v).trim()}`), z.string().trim().max(500).regex(/^https:\/\/[^\s]+$/i, "an https:// address").optional());

/* ───────────── The company's one profile (stored in its Persona) ───────────── */

async function activeFacts(db: DbOrTx, orgId: string, kind: "identity" | "document") {
  return db.select().from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.kind, kind), eq(personaFacts.status, "active")));
}

/** What the Persona says: saved profile fields, else facts learned earlier (VAT, website, team size) and the company name. */
export async function profileOf(db: DbOrTx, orgId: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const [org] = await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId));
  if (org) out.legal_name = org.name;
  const older = await db.select({ title: personaFacts.title }).from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.status, "active"), ne(personaFacts.kind, "identity")));
  for (const f of older) {
    const [label, ...rest] = f.title.split(":");
    const value = rest.join(":").trim();
    if (!value || label.length > 30) continue;
    const l = label.trim().toLowerCase();
    if (/^(vat number|partita iva|ust-idnr\.?|شماره.?ی? مالیاتی)$/.test(l)) out.vat ??= value;
    else if (/^(website|sito( web)?|سایت|وب.?سایت)$/.test(l)) out.website ??= value;
    else if (/^(people|persone|mitarbeitende|تعداد نفرات)$/.test(l)) out.employees ??= value;
  }
  for (const f of await activeFacts(db, orgId, "identity")) {
    const key = String(f.data.key ?? "");
    if (FIELD_KEYS.includes(key)) out[key] = String(f.data.value ?? "");
  }
  return out;
}

export type DocState = { key: string; label: string; state: "ok" | "expiring" | "expired" | "missing"; validUntil: string | null };

export async function docsOf(db: DbOrTx, orgId: string, lang: string, now = new Date()): Promise<DocState[]> {
  const rows = await activeFacts(db, orgId, "document");
  return DOC_KEYS.map((key) => {
    const f = rows.find((r) => r.data.key === key);
    const until = f?.dueAt ?? null;
    const state: DocState["state"] = !f ? "missing" : !until ? "ok" : until.getTime() < now.getTime() ? "expired" : until.getTime() < now.getTime() + 30 * DAY ? "expiring" : "ok";
    return { key, label: docLabel(key, lang), state, validUntil: until?.toISOString().slice(0, 10) ?? null };
  });
}

/** Replaces the active fact of the same key; the old one stays as superseded (history is never overwritten). */
async function upsertFact(tx: DbOrTx, actor: Actor, orgId: string, kind: "identity" | "document", key: string, title: string, data: Record<string, unknown>, dueAt: Date | null) {
  const p = await ensurePersona(tx, actor, orgId);
  const old = (await activeFacts(tx, orgId, kind)).filter((f) => f.data.key === key);
  const same = old.find((f) => f.title === title && (f.dueAt?.getTime() ?? null) === (dueAt?.getTime() ?? null));
  if (same) return same;
  const [row] = await tx
    .insert(personaFacts)
    .values({ orgId, personaId: p.id, area: kind === "identity" ? "profile" : "contracts", kind, title, data, dueAt, source: "sharing", basis: "contract", status: "active", visibility: "private", supersedes: old[0]?.id ?? null, createdBy: actorRef(actor) })
    .returning();
  if (old.length) await tx.update(personaFacts).set({ status: "superseded" }).where(inArray(personaFacts.id, old.map((o) => o.id)));
  await audit(tx, actor, "persona.fact_added", { type: "persona_fact", id: row.id }, old[0] ? { title: old[0].title } : null, { kind, key, source: "sharing" });
  const version = await bump(tx, p.id);
  await emit(tx, actor, "persona.updated", { type: "persona", id: p.id }, { orgId, op: "profile", source: "sharing", added: [row.id], suggested: [], version });
  return row;
}

/** The company adds or corrects one detail. Empty = removed. */
export async function setProfileField(db: Db, actor: Actor, orgId: string, key: string, value: string, lang = "en") {
  if (!FIELD_KEYS.includes(key)) throw new AppError(400, "invalid", "unknown field");
  const v = value.replace(/\s+/g, " ").trim().slice(0, 500);
  return db.transaction(async (tx) => {
    if (!v) {
      const old = (await activeFacts(tx, orgId, "identity")).filter((f) => f.data.key === key);
      if (old.length) await tx.update(personaFacts).set({ status: "removed" }).where(inArray(personaFacts.id, old.map((o) => o.id)));
      return null;
    }
    return upsertFact(tx, actor, orgId, "identity", key, `${fieldLabel(key, lang)}: ${v}`, { key, value: v }, null);
  });
}

/** The company has a document (optionally valid until a date): the date feeds the 30-day renewal reminder. */
export async function setDocument(db: Db, actor: Actor, orgId: string, key: string, validUntil: string | null, lang = "en") {
  if (!DOC_KEYS.includes(key)) throw new AppError(400, "invalid", "unknown document");
  const until = validUntil && /^\d{4}-\d{2}-\d{2}$/.test(validUntil) ? new Date(`${validUntil}T12:00:00Z`) : null;
  const title = until ? `${docLabel(key, lang)}: ${sharingCopy(lang).docValid.replace("{d}", validUntil!)}` : docLabel(key, lang);
  return db.transaction((tx) => upsertFact(tx, actor, orgId, "document", key, title, { key }, until));
}

/* ───────────── Providers (data rows) ───────────── */

export const platformInput = z.object({
  name: z.string().trim().min(2).max(80),
  kind: z.enum(PLATFORM_KINDS).default("other"),
  country: z.preprocess((v) => (v === "" || v == null ? undefined : String(v).toUpperCase()), z.string().regex(/^[A-Z]{2}$/).optional()),
  website: https,
  fields: z.array(z.enum(FIELD_KEYS as [string, ...string[]])).default([]),
  docs: z.array(z.enum(DOC_KEYS as [string, ...string[]])).default([]),
  areas: z.array(z.enum(SHARE_AREAS as [string, ...string[]])).default([]),
  note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(300).optional()),
  status: z.enum(["listed", "private", "hidden"]).default("listed"),
});

export type ProviderView = { id: string; name: string; kind: string; country: string | null; website: string | null; fields: string[]; docs: string[]; areas: string[]; own: boolean };
const pview = (p: typeof platforms.$inferSelect): ProviderView => ({ id: p.id, name: p.name, kind: p.kind, country: p.country, website: p.website, fields: p.fields, docs: p.docs, areas: p.areas, own: p.status === "private" });

async function uniqueSlug(tx: DbOrTx, name: string) {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const s = i ? `${base}-${i + 1}` : base;
    const [hit] = await tx.select({ id: platforms.id }).from(platforms).where(eq(platforms.slug, s));
    if (!hit) return s;
  }
  return `${base}-${randomBytes(3).toString("hex")}`;
}

/** Providers a company can pick: listed ones (its country and international first) and the ones it named itself. */
export async function providersFor(db: DbOrTx, orgId: string, country: string | null) {
  const rows = await db.select().from(platforms).where(or(eq(platforms.status, "listed"), and(eq(platforms.status, "private"), eq(platforms.ownerOrgId, orgId)))).orderBy(platforms.name);
  const score = (p: (typeof rows)[number]) => (p.status === "private" ? 0 : p.country === country ? 1 : p.country == null ? 2 : 3);
  return rows.filter((p) => score(p) < 3 || !country).sort((a, b) => score(a) - score(b)).map(pview);
}

/** The team adds or edits a provider row (Cockpit › Data sharing). */
export async function savePlatform(db: Db, actor: Actor, id: string | null, raw: unknown) {
  const p = platformInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  return db.transaction(async (tx) => {
    const values = { name: v.name, kind: v.kind, country: v.country ?? null, website: v.website ?? null, fields: v.fields, docs: v.docs, areas: v.areas, note: v.note ?? null, status: v.status };
    if (id) {
      const [before] = await tx.select().from(platforms).where(eq(platforms.id, id));
      if (!before) throw notFound("provider");
      const [row] = await tx.update(platforms).set({ ...values, ownerOrgId: v.status === "private" ? before.ownerOrgId : null }).where(eq(platforms.id, id)).returning();
      await audit(tx, actor, "platform.updated", { type: "platform", id }, { status: before.status, fields: before.fields, docs: before.docs, areas: before.areas }, { status: row.status, fields: row.fields, docs: row.docs, areas: row.areas });
      return row;
    }
    const [row] = await tx.insert(platforms).values({ ...values, slug: await uniqueSlug(tx, v.name), createdBy: actorRef(actor) }).returning();
    await audit(tx, actor, "platform.created", { type: "platform", id: row.id }, null, values);
    return row;
  });
}

/* ───────────── Grants ───────────── */

export const grantInput = z.object({
  platformId: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.uuid().optional()),
  // a provider the company names itself (when it is not in the list)
  providerName: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().min(2).max(80).optional()),
  providerKind: z.enum(PLATFORM_KINDS).default("other"),
  purpose: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().max(300).optional()),
  fields: z.array(z.string()).max(40).default([]),
  docs: z.array(z.string()).max(20).default([]),
  fileIds: z.array(z.uuid()).max(50).default([]),
  areas: z.array(z.string()).max(20).default([]),
  days: z.coerce.number().refine((d) => (SHARE_DAYS as readonly number[]).includes(d), "pick a duration").default(30),
  email: z.preprocess((v) => (v === "" || v == null ? undefined : String(v).trim()), z.email().max(200).optional()),
});
export type GrantInput = z.input<typeof grantInput>;

const newToken = () => {
  const token = `sh_${randomBytes(24).toString("base64url")}`;
  return { token, tokenHash: hash(token), tokenPrefix: token.slice(0, 9) };
};

/** Records the relation in the company's Persona (deals › platform), once per provider. */
async function rememberInPersona(tx: DbOrTx, actor: Actor, orgId: string, p: typeof platforms.$inferSelect, lang: string) {
  const persona = await ensurePersona(tx, actor, orgId);
  const have = await tx.select({ id: personaFacts.id, data: personaFacts.data }).from(personaFacts).where(and(eq(personaFacts.orgId, orgId), eq(personaFacts.kind, "platform"), eq(personaFacts.status, "active")));
  const same = have.find((f) => f.data.platformId === p.id);
  if (same) return same.id;
  const title = sharingCopy(lang).learnedTitle.replace("{p}", p.name);
  const [f] = await tx
    .insert(personaFacts)
    .values({ orgId, personaId: persona.id, area: "deals", kind: "platform", title, detail: p.kind, data: { platformId: p.id, kind: p.kind }, source: "sharing", basis: "contract", status: "active", visibility: "private", createdBy: actorRef(actor) })
    .returning({ id: personaFacts.id });
  const version = await bump(tx, persona.id);
  await emit(tx, actor, "persona.updated", { type: "persona", id: persona.id }, { orgId, op: "learned", source: "sharing", added: [f.id], suggested: [], version });
  await audit(tx, actor, "persona.fact_added", { type: "persona_fact", id: f.id }, null, { area: "deals", kind: "platform", title, source: "sharing" });
  return f.id;
}

/**
 * The company's yes. Scope is checked against what exists: known field keys, document kinds, Persona areas and only
 * the company's OWN workspace files. Returns the private link once (only its hash is kept).
 */
export async function grantAccess(db: Db, actor: Actor, orgId: string, raw: GrantInput, lang = "en", now = new Date()) {
  const parsed = grantInput.safeParse(raw);
  if (!parsed.success) throw new AppError(400, "invalid", parsed.error.issues[0]?.message ?? "invalid input");
  const v = parsed.data;
  const fields = [...new Set(v.fields)].filter((f) => FIELD_KEYS.includes(f));
  const docs = [...new Set(v.docs)].filter((d) => DOC_KEYS.includes(d));
  const areas = [...new Set(v.areas)].filter((a) => SHARE_AREAS.includes(a));
  if (!fields.length && !docs.length && !v.fileIds.length && !areas.length) throw new AppError(400, "invalid", "tick at least one thing to share");
  return db.transaction(async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId));
    if (!org) throw notFound("organization");
    // the provider: a listed row, the company's own named one, or a new private row it names now
    let p: typeof platforms.$inferSelect | undefined;
    if (v.platformId) {
      [p] = await tx.select().from(platforms).where(and(eq(platforms.id, v.platformId), or(eq(platforms.status, "listed"), and(eq(platforms.status, "private"), eq(platforms.ownerOrgId, orgId)))));
      if (!p) throw notFound("provider");
    } else if (v.providerName) {
      [p] = await tx.select().from(platforms).where(and(eq(platforms.status, "private"), eq(platforms.ownerOrgId, orgId), sql`lower(${platforms.name}) = ${v.providerName.toLowerCase()}`));
      if (!p) {
        [p] = await tx.insert(platforms).values({ slug: await uniqueSlug(tx, `${v.providerName}-${org.slug}`), name: v.providerName, kind: v.providerKind, status: "private", ownerOrgId: orgId, createdBy: actorRef(actor) }).returning();
        await audit(tx, actor, "platform.created", { type: "platform", id: p.id }, null, { name: p.name, status: "private", orgId });
      }
    } else throw new AppError(400, "invalid", "pick or name the provider");
    const files = v.fileIds.length ? await tx.select({ id: workspaceFiles.id }).from(workspaceFiles).where(and(eq(workspaceFiles.orgId, orgId), isNull(workspaceFiles.partnerId), inArray(workspaceFiles.id, v.fileIds))) : [];
    if (files.length !== new Set(v.fileIds).size) throw new AppError(400, "invalid", "a file that is not your company's");
    const t = newToken();
    const expiresAt = new Date(now.getTime() + v.days * DAY);
    const factId = await rememberInPersona(tx, actor, orgId, p, lang);
    const [g] = await tx
      .insert(accessGrants)
      .values({ orgId, platformId: p.id, purpose: v.purpose ?? null, fields, docs, fileIds: files.map((f) => f.id), areas, recipientEmail: v.email ?? null, locale: lang, tokenHash: t.tokenHash, tokenPrefix: t.tokenPrefix, expiresAt, factId, grantedBy: actorRef(actor), demo: org.demo })
      .returning();
    const scope = { fields, docs, files: files.length, areas, days: v.days, expiresAt: expiresAt.toISOString() };
    await emit(tx, actor, "access.granted", { type: "access_grant", id: g.id }, { orgId, platformId: p.id, name: p.name, kind: p.kind, ...scope });
    // the consent record: what, to whom, until when, by whom
    await audit(tx, actor, "access.granted", { type: "access_grant", id: g.id }, null, { provider: p.name, purpose: v.purpose ?? null, ...scope, emailed: Boolean(v.email) });
    if (v.email) await queue(tx, { audience: "lead", email: v.email, name: p.name, locale: lang, orgId }, "accessShared", { from: org.name, provider: p.name, purpose: v.purpose ?? "—", date: expiresAt.toISOString().slice(0, 10), link: shareUrl(t.token) });
    return { grant: g, token: t.token, url: shareUrl(t.token), provider: pview(p) };
  });
}

async function ownGrant(tx: DbOrTx, orgId: string, id: string) {
  const [g] = await tx.select().from(accessGrants).where(and(eq(accessGrants.id, id), eq(accessGrants.orgId, orgId)));
  if (!g) throw notFound("access");
  return g;
}

/** The company stops access at once (the link answers "no longer valid" from now on). */
export async function revokeAccess(db: Db, actor: Actor, orgId: string, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const g = await ownGrant(tx, orgId, id);
    if (g.revokedAt) return g;
    const [row] = await tx.update(accessGrants).set({ revokedAt: now }).where(eq(accessGrants.id, id)).returning();
    await emit(tx, actor, "access.revoked", { type: "access_grant", id }, { orgId, platformId: g.platformId });
    await audit(tx, actor, "access.revoked", { type: "access_grant", id }, { revokedAt: null }, { revokedAt: now.toISOString() });
    return row;
  });
}

/** A new link for the same access (the old one stops working): for a link sent to the wrong person or lost. */
export async function replaceLink(db: Db, actor: Actor, orgId: string, id: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const g = await ownGrant(tx, orgId, id);
    if (g.revokedAt || g.expiresAt.getTime() <= now.getTime()) throw new AppError(409, "ended", "this access has ended; give a new one");
    const t = newToken();
    await tx.update(accessGrants).set({ tokenHash: t.tokenHash, tokenPrefix: t.tokenPrefix }).where(eq(accessGrants.id, id));
    await audit(tx, actor, "access.link_replaced", { type: "access_grant", id }, { tokenPrefix: g.tokenPrefix }, { tokenPrefix: t.tokenPrefix });
    return { token: t.token, url: shareUrl(t.token) };
  });
}

export type GrantView = {
  id: string;
  provider: ProviderView;
  purpose: string | null;
  what: string[];
  state: "active" | "expired" | "revoked";
  expiresAt: string;
  endedAt: string | null;
  views: number;
  lastViewedAt: string | null;
  recipientEmail: string | null;
  log: { at: string; what: string; detail: string | null }[];
};

const stateOf = (g: typeof accessGrants.$inferSelect, now: Date) => (g.revokedAt ? "revoked" : g.expiresAt.getTime() <= now.getTime() ? "expired" : "active");

/** What each grant shares, in plain words for the company. */
function whatOf(g: typeof accessGrants.$inferSelect, lang: string, fileNames: Map<string, string>) {
  return [...g.fields.map((f) => fieldLabel(f, lang)), ...g.docs.map((d) => docLabel(d, lang)), ...g.fileIds.map((id) => fileNames.get(id) ?? "?"), ...g.areas.map((a) => areaName(a, lang))];
}

/** The company's grants (active first, ended ones of the last 90 days) with their access log. */
export async function grantsFor(db: DbOrTx, orgId: string, lang: string, now = new Date()): Promise<GrantView[]> {
  const rows = await db.select({ g: accessGrants, p: platforms }).from(accessGrants).innerJoin(platforms, eq(platforms.id, accessGrants.platformId)).where(and(eq(accessGrants.orgId, orgId), gte(accessGrants.expiresAt, new Date(now.getTime() - 90 * DAY)))).orderBy(desc(accessGrants.createdAt));
  if (!rows.length) return [];
  const fileIds = [...new Set(rows.flatMap((r) => r.g.fileIds))];
  const names = fileIds.length ? await db.select({ id: workspaceFiles.id, name: workspaceFiles.name }).from(workspaceFiles).where(and(eq(workspaceFiles.orgId, orgId), inArray(workspaceFiles.id, fileIds))) : [];
  const fileNames = new Map(names.map((n) => [n.id, n.name]));
  const logs = await db.select().from(accessLog).where(and(eq(accessLog.orgId, orgId), inArray(accessLog.grantId, rows.map((r) => r.g.id)))).orderBy(desc(accessLog.at)).limit(200);
  const rank = { active: 0, expired: 1, revoked: 1 };
  return rows
    .map(({ g, p }) => {
      const state = stateOf(g, now);
      return {
        id: g.id,
        provider: pview(p),
        purpose: g.purpose,
        what: whatOf(g, lang, fileNames),
        state,
        expiresAt: g.expiresAt.toISOString(),
        endedAt: g.revokedAt?.toISOString() ?? (state === "expired" ? g.expiresAt.toISOString() : null),
        views: g.views,
        lastViewedAt: g.lastViewedAt?.toISOString() ?? null,
        recipientEmail: g.recipientEmail,
        log: logs.filter((l) => l.grantId === g.id).slice(0, 20).map((l) => ({ at: l.at.toISOString(), what: l.what, detail: l.detail })),
      } as GrantView;
    })
    .sort((a, b) => rank[a.state] - rank[b.state]);
}

/** Everything the "Share data" page and the chat card show. */
export async function sharingHome(db: DbOrTx, orgId: string, lang: string, now = new Date()) {
  const [org] = await db.select({ country: organizations.country }).from(organizations).where(eq(organizations.id, orgId));
  const [grants, providers, profile, docs, files] = await Promise.all([
    grantsFor(db, orgId, lang, now),
    providersFor(db, orgId, org?.country ?? null),
    profileOf(db, orgId),
    docsOf(db, orgId, lang, now),
    db.select({ id: workspaceFiles.id, name: workspaceFiles.name, at: workspaceFiles.createdAt }).from(workspaceFiles).where(and(eq(workspaceFiles.orgId, orgId), isNull(workspaceFiles.partnerId))).orderBy(desc(workspaceFiles.createdAt)).limit(30),
  ]);
  const fields = PROFILE_FIELDS.map((f) => ({ key: f.key, label: fieldLabel(f.key, lang), value: profile[f.key] ?? null, personal: Boolean(f.personal), long: Boolean(f.long) }));
  const areas = SHARE_AREAS.map((a) => ({ key: a, label: areaName(a, lang) }));
  return { grants, providers, fields, filled: fields.filter((f) => f.value).length, docs, files: files.map((f) => ({ id: f.id, name: f.name, at: f.at.toISOString() })), areas };
}

/* ───────────── The provider's side (no login: the private link) ───────────── */

export type SharedData = {
  company: string;
  us: string;
  provider: string;
  purpose: string | null;
  expiresAt: string;
  locale: string;
  details: { key: string; label: string; value: string | null }[];
  documents: { key: string; label: string; state: string; validUntil: string | null }[];
  files: { id: string; name: string; size: number; type: string }[];
  profile: { area: string; label: string; items: { title: string; detail: string | null }[] }[];
};

async function grantByToken(db: DbOrTx, token: string) {
  if (!/^sh_[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const [r] = await db.select({ g: accessGrants, p: platforms, org: organizations }).from(accessGrants).innerJoin(platforms, eq(platforms.id, accessGrants.platformId)).innerJoin(organizations, eq(organizations.id, accessGrants.orgId)).where(eq(accessGrants.tokenHash, hash(token)));
  return r ?? null;
}

/** Logs one opening; the first one tells the company (access.first_view). */
async function logOpen(db: Db, g: typeof accessGrants.$inferSelect, what: "page" | "api" | "file" | "refused", detail: string | null, now: Date) {
  await db.transaction(async (tx) => {
    await tx.insert(accessLog).values({ grantId: g.id, orgId: g.orgId, what, detail, at: now });
    if (what === "refused") return;
    const first = !g.firstViewedAt;
    await tx.update(accessGrants).set({ views: sql`${accessGrants.views} + 1`, lastViewedAt: now, firstViewedAt: g.firstViewedAt ?? now }).where(eq(accessGrants.id, g.id));
    if (first) await emit(tx, { type: "system", id: "share-link" }, "access.first_view", { type: "access_grant", id: g.id }, { orgId: g.orgId, platformId: g.platformId, what });
  });
}

/**
 * What the provider sees through the link: exactly the ticked scope, read live from the Persona (a corrected detail
 * shows at once). Null = unknown, revoked or expired link (logged as refused when the link was real).
 */
export async function openShared(db: Db, token: string, channel: "page" | "api", now = new Date()): Promise<SharedData | null> {
  const r = await grantByToken(db, token);
  if (!r) return null;
  const { g, p, org } = r;
  if (stateOf(g, now) !== "active") {
    await logOpen(db, g, "refused", channel, now);
    return null;
  }
  const lang = g.locale;
  const [profile, docs, files, facts] = await Promise.all([
    profileOf(db, g.orgId),
    docsOf(db, g.orgId, lang, now),
    g.fileIds.length ? db.select({ id: workspaceFiles.id, name: workspaceFiles.name, size: workspaceFiles.size, type: workspaceFiles.type }).from(workspaceFiles).where(and(eq(workspaceFiles.orgId, g.orgId), isNull(workspaceFiles.partnerId), inArray(workspaceFiles.id, g.fileIds))) : Promise.resolve([]),
    g.areas.length
      ? db.select({ area: personaFacts.area, kind: personaFacts.kind, title: personaFacts.title, detail: personaFacts.detail }).from(personaFacts).where(and(eq(personaFacts.orgId, g.orgId), eq(personaFacts.status, "active"), inArray(personaFacts.area, g.areas), ne(personaFacts.visibility, "owner"))).orderBy(personaFacts.area, personaFacts.createdAt)
      : Promise.resolve([]),
  ]);
  await logOpen(db, g, channel, null, now);
  return {
    company: org.name,
    us: await ourName(db),
    provider: p.name,
    purpose: g.purpose,
    expiresAt: g.expiresAt.toISOString(),
    locale: lang,
    details: g.fields.map((k) => ({ key: k, label: fieldLabel(k, lang), value: profile[k] ?? null })),
    documents: docs.filter((d) => g.docs.includes(d.key)).map((d) => ({ key: d.key, label: d.label, state: d.state, validUntil: d.validUntil })),
    files,
    profile: g.areas.map((a) => ({ area: a, label: areaName(a, lang), items: facts.filter((f) => f.area === a && !SKIP_KINDS.has(f.kind)).map((f) => ({ title: f.title, detail: f.detail })) })),
  };
}

/** One shared file through the link (only a file in the grant, only while it is active). */
export async function openSharedFile(db: Db, token: string, fileId: string, now = new Date()) {
  const r = await grantByToken(db, token);
  if (!r || !r.g.fileIds.includes(fileId)) return null;
  if (stateOf(r.g, now) !== "active") {
    await logOpen(db, r.g, "refused", "file", now);
    return null;
  }
  const [f] = await db.select().from(workspaceFiles).where(and(eq(workspaceFiles.id, fileId), eq(workspaceFiles.orgId, r.g.orgId), isNull(workspaceFiles.partnerId)));
  if (!f) return null;
  const bytes = await getFile(f.fileKey);
  await logOpen(db, r.g, "file", f.name, now);
  return { name: f.name, type: f.type, bytes };
}

/* ───────────── Team side ───────────── */

/** Cockpit › Data sharing: listed providers + counts only (no company's grant content is shown to the team). */
export async function sharingBoard(db: Db, now = new Date()) {
  const rows = await db.select().from(platforms).where(ne(platforms.status, "private")).orderBy(platforms.status, platforms.name);
  const use = await db
    .select({ platformId: accessGrants.platformId, n: count(), active: sql<number>`count(*) filter (where ${accessGrants.revokedAt} is null and ${accessGrants.expiresAt} > ${now.toISOString()})` })
    .from(accessGrants)
    .where(realOrg(accessGrants.orgId))
    .groupBy(accessGrants.platformId);
  // providers companies named themselves, by kind (a pattern to list them for everyone)
  const named = await db
    .select({ name: platforms.name, kind: platforms.kind, n: count() })
    .from(platforms)
    .where(and(eq(platforms.status, "private"), realOrg(platforms.ownerOrgId)))
    .groupBy(platforms.name, platforms.kind)
    .orderBy(desc(count()))
    .limit(30);
  return { rows: rows.map((p) => ({ ...p, grants: Number(use.find((u) => u.platformId === p.id)?.n ?? 0), active: Number(use.find((u) => u.platformId === p.id)?.active ?? 0) })), named: named.map((x) => ({ ...x, n: Number(x.n) })) };
}

export async function sharingKpi(db: DbOrTx, now = new Date()) {
  const [k] = await db
    .select({ active: sql<number>`count(*) filter (where ${accessGrants.revokedAt} is null and ${accessGrants.expiresAt} > ${now.toISOString()})`, companies: sql<number>`count(distinct ${accessGrants.orgId})`, opened: sql<number>`count(*) filter (where ${accessGrants.firstViewedAt} is not null)`, total: count() })
    .from(accessGrants)
    .where(realOrg(accessGrants.orgId));
  return { active: Number(k?.active ?? 0), companies: Number(k?.companies ?? 0), opened: Number(k?.opened ?? 0), total: Number(k?.total ?? 0) };
}
