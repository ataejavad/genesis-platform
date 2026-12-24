import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, count, eq, gte, isNotNull } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { checkups, prospects } from "@/db/schema";
import { LOCALES } from "@/config/locales";
import { CORE_PROCESSES, automationScore, levelFor, nextLevel, type ProcessScore } from "@/config/path";
import { SOLUTION_GROUPS } from "@/config/site-structure";
import { products } from "@/mock/site";
import type { Actor } from "./actor";
import { bookingUrl } from "./booking";
import { AppError, conflict, notFound } from "./errors";
import { planEnv, prospectFromCheckup } from "./crm";
import { audit, emit } from "./events";
import { hubSlug, loadFacts, allResearch } from "./hubs";
import { insertLead, monthStart } from "./leads";

/*
 * Free check-up (doc 15 §6ه.6): one engine, two entrances (form page and concierge chat).
 * Questions and savings rules are templates in Git (data/checkup/<industry>.json); every number in the report
 * is a visible product of the visitor's answers, official sector facts and labelled assumptions.
 */

const text = z.object({ en: z.string().min(1) }).catchall(z.string());
const factor = z.union([
  z.object({ q: z.string(), label: text }),
  z.object({ const: z.number(), label: text }),
  // a market-selection fact in percent (e.g. marginPct), used as a share
  z.object({ fact: z.string(), label: text }),
]);
export const checkupDefSchema = z.object({
  industry: z.string(),
  version: z.number().int(),
  minutes: z.number(),
  questions: z.array(
    z.object({
      id: z.string(),
      multi: z.boolean().default(false),
      // answers become tags that pick the matching hub deadlines
      tags: z.boolean().default(false),
      // false: always asked in the chat, never guessed from a free sentence
      prefill: z.boolean().default(true),
      label: text,
      // words: synonyms in any language that let the chat understand a typed answer
      options: z.array(z.object({ id: z.string(), value: z.number().optional(), label: text, words: z.array(z.string()).default([]) })).min(1),
    }),
  ),
  leaks: z.array(z.object({ id: z.string(), solution: z.string(), title: text, why: text, factors: z.array(factor).min(1) })).min(1),
  // the trade's own words for the 12 core processes of the AI transformation path (src/config/path.ts), by process id
  processes: z.record(z.string(), text).default({}),
});
export type CheckupDef = z.infer<typeof checkupDefSchema>;

const DIR = "data/checkup";

export function checkupIndustries(): string[] {
  return existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")) : [];
}

export function loadCheckupDef(industry: string): CheckupDef | null {
  if (!/^[a-z0-9-]+$/.test(industry)) return null;
  const file = path.join(DIR, `${industry}.json`);
  return existsSync(file) ? withProcessQuestions(checkupDefSchema.parse(JSON.parse(readFileSync(file, "utf8")))) : null;
}

/*
 * Automation score (Javad 2026-12-13): every check-up ends with the same two questions about the 12 core processes of
 * the AI transformation path, so every industry gets a score without extra work. Industry words come from the
 * definition (`processes`), the rest from the generic template. Depth: on its own = 2 (a person still approves at
 * this stage of measuring), with software by hand = 1, otherwise 0.
 */
const NONE = "none";
const PROCESS_PREFIX = "p-";
const PROCESS_Q = {
  auto: { en: "Which of these already run largely on their own, without retyping or chasing?", it: "Quali di queste attività vanno già quasi da sole, senza ricopiare o rincorrere?", de: "Welche dieser Abläufe laufen schon weitgehend von selbst, ohne Abtippen oder Nachlaufen?", fa: "کدام‌یک از این کارها همین حالا تقریباً خودشان انجام می‌شوند، بدون دوباره‌نویسی یا پیگیری دستی؟" },
  software: { en: "Which ones do you do with software, but by hand?", it: "Quali fate con un software, ma a mano?", de: "Welche erledigen Sie mit Software, aber von Hand?", fa: "کدام‌ها را با نرم‌افزار، ولی دستی انجام می‌دهید؟" },
  none: { en: "None of these", it: "Nessuna di queste", de: "Keiner davon", fa: "هیچ‌کدام" },
} as const;

function withProcessQuestions(def: CheckupDef): CheckupDef {
  if (def.questions.some((q) => q.id === "auto")) return def;
  const options = [
    ...CORE_PROCESSES.map((p) => ({ id: `${PROCESS_PREFIX}${p.id}`, label: { ...p.name, ...(def.processes[p.id] ?? {}) }, words: [] as string[] })),
    { id: NONE, label: { ...PROCESS_Q.none }, words: [] as string[] },
  ];
  const q = (id: "auto" | "software") => ({ id, multi: true, tags: false, prefill: false, label: { ...PROCESS_Q[id] }, options });
  return { ...def, minutes: def.minutes + 1, questions: [...def.questions, q("auto"), q("software")] };
}

/** Depth 0–3 per core process from the two process questions (unanswered = by hand). */
export function processScores(answers: Answers): ProcessScore[] {
  const list = (id: string) => new Set([answers[id] ?? []].flat().filter((x) => x.startsWith(PROCESS_PREFIX)).map((x) => x.slice(PROCESS_PREFIX.length)));
  const auto = list("auto");
  const software = list("software");
  return CORE_PROCESSES.map((p) => ({ id: p.id, depth: auto.has(p.id) ? 2 : software.has(p.id) ? 1 : 0 }));
}

const tr = (l: { en: string } & Record<string, string>, lang: string) => l[lang] || l.en;

// The questions in one language, for the form and the chat.
export function localizeDef(def: CheckupDef, lang: string) {
  return {
    industry: def.industry,
    minutes: def.minutes,
    questions: def.questions.map((q) => ({ id: q.id, multi: q.multi, prefill: q.prefill, label: tr(q.label, lang), options: q.options.map((o) => ({ id: o.id, label: tr(o.label, lang), words: o.words })) })),
  };
}
export type LocalizedCheckup = ReturnType<typeof localizeDef>;

/* ───────────── Scoring ───────────── */

export const answersSchema = z.record(z.string().max(40), z.union([z.string().max(40), z.array(z.string().max(40)).max(10)]));
export type Answers = z.infer<typeof answersSchema>;

export type Report = {
  industry: string;
  country: string;
  lang: string;
  version: number;
  total: number;
  // estimated yearly loss as a share of the payroll, so the number means something for every firm size
  payrollPct: number | null;
  leadScore: number;
  leaks: { id: string; title: string; why: string; amount: number; factors: { label: string; value: number }[]; solution: string; priceMonth: number | null; payback: number | null }[];
  deadlines: { id: string; title: string; date: string | null; url: string }[];
  advice?: string;
  /** AI transformation path: share of the 12 core processes that run on their own (reports before 2026-12-13 lack it) */
  automation?: { score: number; level: string; levelName: string; next: { level: string; name: string; more: number } | null; start: string[] };
};

const value = (def: CheckupDef, answers: Answers, qid: string) => {
  const q = def.questions.find((x) => x.id === qid);
  const a = answers[qid];
  return q?.options.find((o) => o.id === a)?.value;
};

export function validateAnswers(def: CheckupDef, answers: Answers) {
  for (const q of def.questions) {
    const a = answers[q.id];
    const ids = new Set(q.options.map((o) => o.id));
    if (q.tags || q.multi) {
      if (a !== undefined && (!Array.isArray(a) || a.some((x) => !ids.has(x)))) throw new AppError(400, "invalid", `bad answer for ${q.id}`);
    } else if (typeof a !== "string" || !ids.has(a)) {
      throw new AppError(400, "invalid", `missing answer for ${q.id}`);
    }
  }
}

export function computeReport(def: CheckupDef, answers: Answers, ctx: { country: string; lang: string; locale: string; now?: Date }): Report {
  validateAnswers(def, answers);
  const research = allResearch().find((r) => r.industry === def.industry && r.country === ctx.country);
  const facts = research ? loadFacts(research) : null;
  const leaks = def.leaks
    .map((leak) => {
      const factors = leak.factors.map((f) => {
        const v = "q" in f ? value(def, answers, f.q) : "const" in f ? f.const : (facts?.facts[f.fact] ?? 0) / 100;
        return { label: tr(f.label, ctx.lang), value: v ?? 0 };
      });
      const amount = Math.round(factors.reduce((p, f) => p * f.value, 1));
      const price = products.find((p) => p.slug === leak.solution)?.plans[0]?.price ?? null;
      return {
        id: leak.id,
        title: tr(leak.title, ctx.lang),
        why: tr(leak.why, ctx.lang),
        amount,
        factors,
        solution: leak.solution,
        priceMonth: price,
        // how many times the yearly saving covers the yearly price
        payback: price ? Math.round((amount / (price * 12)) * 10) / 10 : null,
      };
    })
    .filter((l) => l.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);
  const total = leaks.reduce((s, l) => s + l.amount, 0);
  const team = value(def, answers, "team");
  const hourly = value(def, answers, "hourly");
  const payroll = team && hourly ? team * hourly * 1720 : null;
  const tags = new Set(def.questions.filter((q) => q.tags).flatMap((q) => [answers[q.id] ?? []].flat()));
  const today = (ctx.now ?? new Date()).toISOString().slice(0, 10);
  const deadlines = (research?.deadlines ?? [])
    .filter((d) => (d.tags.includes("all") || d.tags.some((t) => tags.has(t))) && (!d.date || d.date >= today))
    // dated first, soonest on top; a deadline that has passed is no longer one
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
    .map((d) => ({ id: d.id, title: tr(d.title, ctx.lang), date: d.date, url: `/${ctx.locale}/${hubSlug(def.industry, ctx.country)}#d-${d.id}` }));
  return {
    automation: automationOf(def, answers, leaks.map((l) => l.solution), ctx.lang),
    industry: def.industry,
    country: ctx.country,
    lang: ctx.lang,
    version: def.version,
    total,
    payrollPct: payroll ? Math.round((total / payroll) * 1000) / 10 : null,
    // For sales priority only (never shown): size of the problem plus size of the firm.
    leadScore: Math.min(100, Math.round(total / 1000) + Math.min(30, (team ?? 0) / 2)),
    leaks,
    deadlines,
  };
}

/** Score, level and the processes to start with: those in the area of the biggest leaks first, then in path order. */
function automationOf(def: CheckupDef, answers: Answers, solutions: string[], lang: string): Report["automation"] {
  const scores = processScores(answers);
  const level = levelFor(scores);
  const next = nextLevel(scores);
  const areas = solutions.map((s) => SOLUTION_GROUPS.find((g) => g.products.includes(s))?.id).filter(Boolean);
  const rank = (area: string) => { const i = areas.indexOf(area); return i < 0 ? 99 : i; };
  const name = (id: string) => { const p = CORE_PROCESSES.find((x) => x.id === id)!; return tr({ ...p.name, ...(def.processes[id] ?? {}) }, lang); };
  const start = CORE_PROCESSES.filter((p) => (scores.find((x) => x.id === p.id)?.depth ?? 0) < 2)
    .sort((a, b) => rank(a.area) - rank(b.area))
    .slice(0, 3)
    .map((p) => name(p.id));
  return {
    score: automationScore(scores),
    level: level.level,
    levelName: tr(level.name, lang),
    next: next ? { level: next.level.level, name: tr(next.level.name, lang), more: next.more } : null,
    start,
  };
}

// Before the visitor leaves an email they see the problem and its size; the plan (solutions, prices) needs consent.
export function lockedView(r: Report) {
  return { ...r, leadScore: undefined, leaks: r.leaks.map(({ solution: _s, priceMonth: _p, payback: _b, ...l }) => l) };
}
export type LockedReport = ReturnType<typeof lockedView>;

/* ───────────── Storage and the funnel ───────────── */

const localeEnum = z.enum(Object.keys(LOCALES) as [keyof typeof LOCALES, ...(keyof typeof LOCALES)[]]);
export const checkupInput = z.object({
  industry: z.string(),
  country: z.string().length(2).transform((c) => c.toUpperCase()),
  locale: localeEnum,
  // both doors are the same conversation: the check-up page or the chat on the home page
  entrance: z.enum(["page", "home"]),
  source: z.string().max(40).optional(),
  answers: answersSchema,
  transcript: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(80).default([]),
});

export async function startCheckup(db: Db, actor: Actor, raw: unknown) {
  const parsed = checkupInput.safeParse(raw);
  if (!parsed.success) throw new AppError(400, "invalid", parsed.error.issues[0]?.message ?? "invalid input");
  const input = parsed.data;
  const def = loadCheckupDef(input.industry);
  if (!def) throw notFound("check-up for this industry");
  const report = computeReport(def, input.answers, { country: input.country, lang: LOCALES[input.locale].lang, locale: input.locale });
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(checkups)
      .values({ ...input, report, totalEur: report.total })
      .returning({ id: checkups.id });
    const facts = { industry: input.industry, country: input.country, entrance: input.entrance, source: input.source ?? null, totalEur: report.total };
    await emit(tx, actor, "checkup.completed", { type: "checkup", id: row.id }, facts);
    await audit(tx, actor, "checkup.completed", { type: "checkup", id: row.id }, null, facts);
    return { id: row.id, report: lockedView(report) };
  });
}

export async function getCheckup(db: Db, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await db.select().from(checkups).where(eq(checkups.id, id));
  return row ? { ...row, report: row.report as unknown as Report } : null;
}

const ADVICE_WAIT_MS = 6_000;
const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms).unref?.())]);

/** Email + explicit consent unlock the plan; the visitor becomes a lead tied to this check-up. */
export async function unlockCheckup(db: Db, actor: Actor, id: string, raw: Record<string, unknown>, advice?: (r: Report) => Promise<string | null>) {
  const found = await getCheckup(db, id);
  if (!found) throw notFound("check-up");
  // Optional AI-written summary; outside the transaction because it can take seconds. The visitor is waiting
  // in the chat, so after ADVICE_WAIT_MS the fixed template sentence is used instead (the AI call keeps no lock).
  const extra = !found.unlockedAt && advice ? await withTimeout(advice(found.report), ADVICE_WAIT_MS).catch(() => null) : null;
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(checkups).where(eq(checkups.id, id)).for("update");
    const report = { ...(row.report as unknown as Report), ...(extra ? { advice: extra } : {}) };
    const tags = Object.values(row.answers).flatMap((a) => (Array.isArray(a) ? a : []));
    const lead = await insertLead(tx, actor, {
      ...raw,
      industry: row.industry,
      country: row.country,
      locale: row.locale,
      hook: "checkup",
      answers: { checkup: row.id, totalEur: row.totalEur, entrance: row.entrance },
      tags,
    });
    await tx.update(checkups).set({ leadId: lead.id, unlockedAt: row.unlockedAt ?? new Date(), report }).where(eq(checkups.id, id));
    // Into the CRM with the warm sequence (emails wait for Javad's approval).
    await prospectFromCheckup(tx, actor, id, planEnv());
    const facts = { industry: row.industry, entrance: row.entrance, totalEur: row.totalEur, leadScore: report.leadScore };
    await emit(tx, actor, "checkup.unlocked", { type: "checkup", id }, { ...facts, leadId: lead.id });
    await audit(tx, actor, "checkup.unlocked", { type: "checkup", id }, null, facts);
    return report;
  });
}

async function bookLink(tx: DbOrTx, leadId: string, locale: string) {
  const [p] = await tx.select({ id: prospects.id }).from(prospects).where(eq(prospects.key, `lead:${leadId}`));
  return p ? bookingUrl(locale, p.id, "call-request") : null;
}

export async function requestCall(db: Db, actor: Actor, id: string, raw: { phone?: unknown } = {}) {
  const phone = z.string().trim().min(6).max(80).optional().parse(raw.phone ?? undefined);
  if (!z.uuid().safeParse(id).success) throw notFound("check-up");
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(checkups).where(eq(checkups.id, id)).for("update");
    if (!row) throw notFound("check-up");
    if (!row.unlockedAt || !row.leadId) throw conflict("leave an email first");
    if (row.callRequestedAt) return { already: true, bookUrl: await bookLink(tx, row.leadId, row.locale) };
    await tx.update(checkups).set({ callRequestedAt: new Date() }).where(eq(checkups.id, id));
    // A call task due now; the worker also pings Javad on Telegram (answer within 5 minutes).
    await prospectFromCheckup(tx, actor, id, planEnv(), true, phone);
    await emit(tx, actor, "checkup.call_requested", { type: "checkup", id }, { industry: row.industry, entrance: row.entrance, leadId: row.leadId, totalEur: row.totalEur });
    await audit(tx, actor, "checkup.call_requested", { type: "checkup", id }, null, { leadId: row.leadId });
    // the person can pick a time right away in the chat (the same link also goes out by email)
    return { already: false, bookUrl: await bookLink(tx, row.leadId, row.locale) };
  });
}

// KPI per entrance this month: completed → unlocked (lead) → call requested.
export async function checkupFunnel(db: Db, now = new Date()) {
  const since = gte(checkups.createdAt, monthStart(now));
  const by = (where = since) =>
    db.select({ industry: checkups.industry, entrance: checkups.entrance, n: count() }).from(checkups).where(where).groupBy(checkups.industry, checkups.entrance);
  const [done, unlocked, calls] = await Promise.all([by(), by(and(since, isNotNull(checkups.unlockedAt))), by(and(since, isNotNull(checkups.callRequestedAt)))]);
  const key = (r: { industry: string; entrance: string }) => `${r.industry}|${r.entrance}`;
  const get = (rows: typeof done, k: string) => rows.find((r) => key(r) === k)?.n ?? 0;
  return done.map((r) => ({ industry: r.industry, entrance: r.entrance, completed: r.n, unlocked: get(unlocked, key(r)), calls: get(calls, key(r)) }));
}
