import { createHash } from "node:crypto";
import { and, asc, count, countDistinct, desc, eq, gte, inArray, isNotNull, isNull, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { LOCALES, isLocale } from "@/config/locales";
import { MODULES } from "@/config/modules";
import { GATES } from "@/config/persona-modules";
import type { Db, DbOrTx } from "@/db";
import { investorInterests, leads, personas, subscriptions } from "@/db/schema";
import { INVESTOR_KINDS, type InvestorKind } from "@/lib/investor-kinds";
import type { Actor } from "./actor";
import { isDemo, realOrg } from "./demo";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";

/*
 * Investors page, phase A (Javad 2026-12-17, approved 2026-12-18). The company is not registered yet, so the page is
 * information + "register interest" only: no offer of securities, no amount, price, share or payment anywhere (EU
 * Prospectus Regulation / Italian TUF; an srl's quotas reach the public only through an authorised crowdfunding portal).
 *  1. a person or company says which way they would like to work with us (strategic partner, angel, fund, future
 *     crowdfunding) and leaves name + email with consent; free text is optional;
 *  2. Javad gets a Telegram alert and the entry in Cockpit › Investors; promise: a personal answer within two
 *     working days (ops-watch nags after that). Documents (data room) only after a call and an NDA, never on the site;
 *  3. retention: an answered or closed entry loses name, email and text a year after it came in.
 * Phase B (after registration + lawyer) and C (crowdfunding portal at ~20 paying customers) change only the copy.
 */

export { INVESTOR_KINDS, type InvestorKind };
/** Our promise on the page and in the receipt email. */
export const INVESTOR_ANSWER_HOURS = 48;
export const INVESTORS_PER_HOUR = Number(process.env.INVESTORS_PER_HOUR ?? 5);

export const interestInput = z.object({
  locale: z.string().max(10),
  kind: z.enum(INVESTOR_KINDS),
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  company: z.string().trim().max(120).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  // honeypot: people never see it, bots fill it
  website: z.string().max(0).optional(),
});

const callerOf = (ip: string | null) => createHash("sha256").update(`investor:${ip ?? "?"}`).digest("hex").slice(0, 16);

export async function submitInvestorInterest(db: Db, raw: unknown, ctx: { ip: string | null }, now = new Date()) {
  const p = interestInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const locale = isLocale(v.locale) ? v.locale : "en-gb";
  const country = LOCALES[locale].country;
  const who = callerOf(ctx.ip);
  const [recent] = await db.select({ n: count() }).from(investorInterests).where(and(eq(investorInterests.who, who), gte(investorInterests.createdAt, new Date(now.getTime() - 36e5))));
  if (recent.n >= INVESTORS_PER_HOUR) throw new AppError(429, "rate_limited", "too many requests this hour");
  const actor: Actor = { type: "system", id: "public-site" };
  const demo = isDemo(v.name, v.email, v.company);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(investorInterests)
      .values({ kind: v.kind, email: v.email.toLowerCase(), name: v.name, company: v.company || null, message: v.message || null, locale, country, who, consentText: v.consentText, demo, dueAt: new Date(now.getTime() + INVESTOR_ANSWER_HOURS * 36e5), createdAt: now })
      .returning();
    // no name, email or free text in events (they reach automations): the row is the only copy
    const facts = { kind: v.kind, country, company: !!v.company, message: !!v.message, demo };
    await emit(tx, actor, "investor.interest", { type: "investor_interest", id: row.id }, facts);
    await audit(tx, actor, "investor.interest", { type: "investor_interest", id: row.id }, null, facts);
    return { id: row.id };
  });
}

/** Javad answered personally (by email or a call): note what was said or agreed. */
export async function answerInvestor(db: Db, actor: Actor, id: string, note: string | null, now = new Date()) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(investorInterests).where(eq(investorInterests.id, id));
    if (!before) throw notFound("investor interest");
    if (before.answeredAt) throw new AppError(409, "answered", "already answered");
    const [row] = await tx.update(investorInterests).set({ status: "answered", answeredAt: now, note: note?.trim().slice(0, 2000) || null }).where(eq(investorInterests.id, id)).returning();
    await emit(tx, actor, "investor.answered", { type: "investor_interest", id }, { kind: before.kind, hours: Math.round((now.getTime() - before.createdAt.getTime()) / 36e5) });
    await audit(tx, actor, "investor.answered", { type: "investor_interest", id }, { status: before.status }, { status: "answered" });
    return row;
  });
}

/** The conversation ended (or moves on outside the page, e.g. into a phase-B round). */
export async function closeInvestor(db: Db, actor: Actor, id: string) {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(investorInterests).where(eq(investorInterests.id, id));
    if (!before) throw notFound("investor interest");
    const [row] = await tx.update(investorInterests).set({ status: "closed", answeredAt: before.answeredAt ?? new Date() }).where(eq(investorInterests.id, id)).returning();
    await audit(tx, actor, "investor.closed", { type: "investor_interest", id }, { status: before.status }, { status: "closed" });
    return row;
  });
}

/** GDPR erasure on request (the consent text promises it): personal fields go, kind and country stay for counts. */
export async function forgetInvestor(db: Db, actor: Actor, id: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.update(investorInterests).set({ email: null, name: null, company: null, message: null, note: null, status: "closed", answeredAt: sql`coalesce(${investorInterests.answeredAt}, now())` }).where(eq(investorInterests.id, id)).returning({ id: investorInterests.id });
    if (!row) throw notFound("investor interest");
    await audit(tx, actor, "investor.erased", { type: "investor_interest", id }, null, { erased: true });
    return row;
  });
}

export async function listInvestorInterests(db: Db, limit = 200) {
  return db.select().from(investorInterests).orderBy(asc(sql`${investorInterests.answeredAt} is not null`), desc(investorInterests.createdAt)).limit(limit);
}

/** Entries past our two-working-day promise without an answer (demo entries never wake Javad). */
export async function overdueInvestorInterests(db: Db, now = new Date()) {
  return db.select({ id: investorInterests.id, kind: investorInterests.kind, country: investorInterests.country, createdAt: investorInterests.createdAt }).from(investorInterests).where(and(isNull(investorInterests.answeredAt), lt(investorInterests.dueAt, now), eq(investorInterests.demo, false)));
}

/** By kind, for the cockpit and Systems. */
export async function investorBoard(db: Db) {
  const rows = await db.select({ kind: investorInterests.kind, n: count(), open: sql<number>`count(*) filter (where ${investorInterests.answeredAt} is null)`.mapWith(Number) }).from(investorInterests).where(eq(investorInterests.demo, false)).groupBy(investorInterests.kind);
  const by = Object.fromEntries(INVESTOR_KINDS.map((k) => [k, Number(rows.find((r) => r.kind === k)?.n ?? 0)])) as Record<InvestorKind, number>;
  return { total: rows.reduce((t, r) => t + Number(r.n), 0), open: rows.reduce((t, r) => t + r.open, 0), by };
}

/** Retention: answered or closed entries lose name, email and text a year after they came in (kind and country stay). */
export async function forgetOldInvestorInterests(db: DbOrTx, before: Date) {
  const rows = await db
    .update(investorInterests)
    .set({ email: null, name: null, company: null, message: null })
    .where(and(inArray(investorInterests.status, ["answered", "closed"]), lt(investorInterests.createdAt, before), isNotNull(investorInterests.email)))
    .returning({ id: investorInterests.id });
  return rows.length;
}

/* ───────────── Live numbers on the page ───────────── */

/*
 * Only real numbers, straight from the database (demo and test records left out), refreshed on every visit. A traction
 * number appears only once it passes its threshold, so the page never shows "0 customers": until then the row is
 * simply not there. Build numbers (what already runs) are always shown.
 */
export type InvestorMetric = { id: "paying" | "personas" | "subscribers" | "hubs" | "languages" | "solutions" | "processes"; value: number };

export const METRIC_FLOOR: Record<InvestorMetric["id"], number> = {
  paying: GATES[0].paying, // first company gate: 3 paying customers
  personas: 10,
  subscribers: 50,
  hubs: 1,
  languages: 1,
  solutions: 1,
  processes: 1,
};

export async function investorMetrics(db: Db, build: { hubs: number; solutions: number }): Promise<InvestorMetric[]> {
  const [[paying], [persona], [subs]] = await Promise.all([
    db.select({ n: countDistinct(subscriptions.orgId) }).from(subscriptions).where(and(eq(subscriptions.status, "active"), realOrg(subscriptions.orgId))),
    db.select({ n: count() }).from(personas).where(and(eq(personas.demo, false), ne(personas.seededFrom, "internal"), realOrg(personas.orgId))),
    db.select({ n: count() }).from(leads).where(and(isNotNull(leads.confirmedAt), isNull(leads.unsubscribedAt), sql`(${leads.hook} = 'newsletter' or 'newsletter' = any(${leads.tags}))`, sql`${leads.email} not like '%@local.test'`)),
  ]);
  const all: InvestorMetric[] = [
    { id: "paying", value: Number(paying.n) },
    { id: "personas", value: Number(persona.n) },
    { id: "subscribers", value: Number(subs.n) },
    { id: "hubs", value: build.hubs },
    { id: "solutions", value: build.solutions },
    { id: "processes", value: MODULES.length },
    { id: "languages", value: Object.keys(LOCALES).length },
  ];
  return all.filter((m) => m.value >= METRIC_FLOOR[m.id]);
}
