import { createHash } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { customCopy } from "@/config/custom-copy";
import { LOCALES, isLocale } from "@/config/locales";
import { SOLUTION_GROUPS } from "@/config/site-structure";
import type { Db, DbOrTx } from "@/db";
import { customRequests } from "@/db/schema";
import { liveOf } from "@/lib/catalog";
import { CUSTOM_HOOK, fitCheck, OUTCOMES, patternOf, PRODUCTIZE_AT, SIZES, TIMINGS } from "@/lib/custom-fit";
import { detectNeeds, solutionsFor } from "@/lib/site-chat-rules";
import { pick, products } from "@/mock/site";
import type { Actor } from "./actor";
import { getCatalog } from "./catalog";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { insertLead } from "./leads";

/*
 * "A dedicated solution for your company" (Javad 2026-12-12). We are an integrator, not a software house, so a
 * problem we do not list goes through one system instead of ad-hoc work:
 *  1. the company answers six questions (no form: one question at a time) and leaves an email with consent;
 *  2. a listed solution that already covers it is shown at once (catalogue first);
 *  3. the fit filter (src/lib/custom-fit.ts) suggests fit / review / outside with reasons; nothing is declined
 *     automatically: a person answers within one working day (ops-watch "custom" nags otherwise);
 *  4. the answer is one of three: paid diagnosis at a fixed price (credited to the project), the listed solution, or
 *     an honest "not for us"; it is emailed in the company's language;
 *  5. requests with the same area, outcome and trade form a pattern; at PRODUCTIZE_AT the cockpit and Telegram say
 *     "make it a catalogue product" (custom work feeds the catalogue, principle "systems thinking").
 */

/** Our promise on the page and in the email. */
export const ANSWER_HOURS = 24;
export const CUSTOM_PER_HOUR = Number(process.env.CUSTOM_REQUESTS_PER_HOUR ?? 5);

const AREAS: [string, ...string[]] = ["other", ...SOLUTION_GROUPS.map((g) => g.id)];

export const customInput = z.object({
  locale: z.string().max(10),
  area: z.enum(AREAS),
  problem: z.string().trim().min(15).max(3000),
  outcome: z.enum(OUTCOMES),
  size: z.enum(SIZES),
  industry: z.string().trim().min(2).max(60),
  industryText: z.string().trim().max(80).optional(),
  timing: z.enum(TIMINGS),
  email: z.email().max(200),
  company: z.string().trim().max(120).optional(),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  // honeypot: people never see it, bots fill it
  website: z.string().max(0).optional(),
});

export const callerOf = (ip: string | null) => createHash("sha256").update(`custom:${ip ?? "?"}`).digest("hex").slice(0, 16);

/**
 * A listed solution for this trade that already covers the problem (public catalogue), or null. When the company
 * named an area, only that area's solutions count (a word like "invoice" must not send field reports to incentives).
 */
export function catalogueMatch(problem: string, industry: string, area = "other") {
  const inArea = SOLUTION_GROUPS.find((g) => g.id === area)?.products;
  for (const need of detectNeeds(problem)) {
    const slug = solutionsFor[need].find((s) => (!inArea || inArea.includes(s)) && products.some((p) => p.slug === s && p.industries.includes(industry)));
    if (slug) return slug;
  }
  return null;
}

export async function submitCustomRequest(db: Db, raw: unknown, ctx: { ip: string | null; visitor?: string | null }, now = new Date()) {
  const p = customInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const v = p.data;
  const locale = isLocale(v.locale) ? v.locale : "en-gb";
  const country = LOCALES[locale].country;
  const live = liveOf(await getCatalog(db));
  const known = live.some((i) => i.slug === v.industry);
  const industry = known ? v.industry : "other";
  const who = callerOf(ctx.ip);
  const [recent] = await db.select({ n: count() }).from(customRequests).where(and(eq(customRequests.who, who), gte(customRequests.createdAt, new Date(now.getTime() - 36e5))));
  if (recent.n >= CUSTOM_PER_HOUR) throw new AppError(429, "rate_limited", "too many requests this hour");

  const { verdict, flags } = fitCheck({ problem: v.problem, size: v.size, industryKnown: known });
  const matchSlug = known ? catalogueMatch(v.problem, industry, v.area) : null;
  const pattern = patternOf(v.area, v.outcome, industry);
  const actor: Actor = { type: "system", id: "public-site" };

  const result = await db.transaction(async (tx) => {
    const lead = await insertLead(tx, actor, { email: v.email, industry, country, locale, hook: CUSTOM_HOOK, tags: [v.area, v.outcome], answers: { size: v.size, timing: v.timing }, consent: true, consentText: v.consentText });
    const [row] = await tx
      .insert(customRequests)
      .values({
        leadId: lead.id,
        email: v.email.toLowerCase(),
        company: v.company || null,
        locale,
        country,
        industry,
        industryText: known ? null : (v.industryText || null),
        area: v.area,
        outcome: v.outcome,
        size: v.size,
        timing: v.timing,
        problem: v.problem,
        matchSlug,
        verdict,
        flags,
        pattern,
        who,
        consentText: v.consentText,
        dueAt: new Date(now.getTime() + ANSWER_HOURS * 36e5),
        createdAt: now,
      })
      .returning();
    // no email or free text in events (they reach automations): the row is the only copy
    const facts = { area: v.area, outcome: v.outcome, size: v.size, timing: v.timing, industry, country, verdict, flags, match: matchSlug, visitor: ctx.visitor || "anonymous" };
    await emit(tx, actor, "custom_request.created", { type: "custom_request", id: row.id }, facts);
    await audit(tx, actor, "custom_request.created", { type: "custom_request", id: row.id }, null, facts);
    // the pattern just reached the threshold: time to make it a catalogue product
    const [same] = await tx.select({ n: count() }).from(customRequests).where(and(eq(customRequests.pattern, pattern), isNull(customRequests.productizedAt), sql`${customRequests.verdict} <> 'outside'`));
    if (verdict !== "outside" && same.n === PRODUCTIZE_AT) {
      await emit(tx, actor, "custom_request.pattern", { type: "custom_pattern", id: pattern }, { pattern, area: v.area, outcome: v.outcome, industry, count: same.n });
    }
    return row;
  });

  const product = matchSlug ? products.find((x) => x.slug === matchSlug) : undefined;
  return {
    id: result.id,
    match: product ? { slug: product.slug, name: pick(product.name, locale), href: `/${locale}/market/${product.slug}?industry=${industry}&country=${country.toLowerCase()}` } : null,
  };
}

/* ───────────── Our answer (cockpit) ───────────── */

export const answerInput = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("diagnosis"), priceEur: z.coerce.number().int().min(0).max(50000), note: z.string().max(2000).optional() }),
  z.object({ decision: z.literal("matched"), slug: z.string().min(2).max(60), note: z.string().max(2000).optional() }),
  z.object({ decision: z.literal("declined"), note: z.string().max(2000).optional() }),
]);

const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const eur = (n: number, locale: string) => new Intl.NumberFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[locale.slice(0, 2)] ?? "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

/** The text the company receives, in its language: the standard answer for the decision plus the person's note. */
export function replyText(locale: string, a: z.infer<typeof answerInput>, ctx: { industry: string; country: string }) {
  const r = customCopy(locale).replies;
  const base =
    a.decision === "diagnosis"
      ? r.diagnosis.replace("{price}", eur(a.priceEur, locale))
      : a.decision === "matched"
        ? r.matched.replace("{link}", `${appUrl()}/${locale}/market/${a.slug}?industry=${ctx.industry}&country=${ctx.country.toLowerCase()}`)
        : r.declined;
  return a.note?.trim() ? `${base}\n\n${a.note.trim()}` : base;
}

export async function answerCustomRequest(db: Db, actor: Actor, id: string, raw: unknown, now = new Date()) {
  const p = answerInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const a = p.data;
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(customRequests).where(eq(customRequests.id, id));
    if (!before) throw notFound("custom request");
    if (before.answeredAt) throw new AppError(409, "answered", "request already answered");
    if (a.decision === "matched" && !products.some((x) => x.slug === a.slug)) throw notFound("solution");
    const reply = replyText(before.locale, a, before);
    const status = a.decision === "diagnosis" ? "diagnosis" : a.decision;
    const [row] = await tx
      .update(customRequests)
      .set({ status, reply, answeredAt: now, diagnosisEur: a.decision === "diagnosis" ? a.priceEur : null, matchSlug: a.decision === "matched" ? a.slug : before.matchSlug })
      .where(eq(customRequests.id, id))
      .returning();
    const facts = { decision: a.decision, priceEur: a.decision === "diagnosis" ? a.priceEur : null, pattern: before.pattern, verdict: before.verdict };
    await emit(tx, actor, "custom_request.answered", { type: "custom_request", id }, facts);
    await audit(tx, actor, "custom_request.answered", { type: "custom_request", id }, { status: before.status }, { status, ...facts });
    return row;
  });
}

/** After the answer: the company became a customer (won) or the request ended (closed). */
export async function closeCustomRequest(db: Db, actor: Actor, id: string, outcome: "won" | "closed") {
  return db.transaction(async (tx) => {
    const [before] = await tx.select().from(customRequests).where(eq(customRequests.id, id));
    if (!before) throw notFound("custom request");
    const [row] = await tx.update(customRequests).set({ status: outcome }).where(eq(customRequests.id, id)).returning();
    await emit(tx, actor, "custom_request.closed", { type: "custom_request", id }, { outcome, pattern: before.pattern, diagnosisEur: before.diagnosisEur });
    await audit(tx, actor, "custom_request.closed", { type: "custom_request", id }, { status: before.status }, { status: outcome });
    return row;
  });
}

/* ───────────── Lists for the cockpit and the watchdog ───────────── */

export async function listCustomRequests(db: Db, limit = 200) {
  return db.select().from(customRequests).orderBy(asc(sql`${customRequests.answeredAt} is not null`), desc(customRequests.createdAt)).limit(limit);
}

/** Requests past our one-working-day promise without an answer. */
export async function overdueCustomRequests(db: Db, now = new Date()) {
  return db.select({ id: customRequests.id, industry: customRequests.industry, country: customRequests.country, area: customRequests.area, createdAt: customRequests.createdAt }).from(customRequests).where(and(isNull(customRequests.answeredAt), lt(customRequests.dueAt, now)));
}

/** Patterns with PRODUCTIZE_AT or more requests that are not a catalogue product yet. */
export async function productizeCandidates(db: Db) {
  const rows = await db
    .select({ pattern: customRequests.pattern, area: customRequests.area, outcome: customRequests.outcome, industry: customRequests.industry, n: count(), won: sql<number>`count(*) filter (where ${customRequests.status} = 'won')`.mapWith(Number), last: sql<Date>`max(${customRequests.createdAt})` })
    .from(customRequests)
    .where(and(isNull(customRequests.productizedAt), sql`${customRequests.verdict} <> 'outside'`))
    .groupBy(customRequests.pattern, customRequests.area, customRequests.outcome, customRequests.industry);
  return rows.filter((r) => r.n >= PRODUCTIZE_AT).sort((a, b) => b.n - a.n);
}

/** The pattern became a catalogue product (or Javad decided against it): it stops being suggested. */
export async function markProductized(db: Db, actor: Actor, pattern: string, slug: string | null, now = new Date()) {
  return db.transaction(async (tx) => {
    const done = await tx.update(customRequests).set({ productizedAt: now }).where(and(eq(customRequests.pattern, pattern), isNull(customRequests.productizedAt))).returning({ id: customRequests.id });
    if (!done.length) throw notFound("pattern");
    await emit(tx, actor, "custom_request.productized", { type: "custom_pattern", id: pattern }, { pattern, slug, requests: done.length });
    await audit(tx, actor, "custom_request.productized", { type: "custom_pattern", id: pattern }, null, { slug, requests: done.length });
    return done.length;
  });
}

/** Retention: closed requests lose the email a year after they came in (the pattern and the problem stay). */
export async function forgetOldCustomRequests(db: DbOrTx, before: Date) {
  const rows = await db
    .update(customRequests)
    .set({ email: null, company: null })
    .where(and(inArray(customRequests.status, ["declined", "closed", "matched", "diagnosis"]), lt(customRequests.createdAt, before), sql`${customRequests.email} is not null`))
    .returning({ id: customRequests.id });
  return rows.length;
}
