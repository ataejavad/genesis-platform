import { readFileSync } from "node:fs";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { events } from "@/db/schema";
import { allowedEur, siteChatEnabled, siteTurn } from "@/agents/site-chat";
import { detectNeeds, faqReply, langOf, safeReply, wantsHuman } from "@/lib/site-chat-rules";
import { liveOf } from "@/lib/catalog";
import type { Actor } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { getCatalog } from "./catalog";
import { audit, emit } from "./events";
import { redact } from "./redact";

/*
 * Agent quality evals (2026-12-11, AI-modernity gap "agent answers are not tested automatically").
 * Golden cases live in Git (data/evals/agents.json); every bad answer found in production becomes a new case.
 *  - offline suites (CI, every push: tests/evals.test.ts): the guard that stops invented prices and promises, the
 *    built-in answers (intent, hand-over to a person, needs, language) and the personal-data filter before any model;
 *  - live suite (weekly job agents.evals, Monday 06:30): the site chat's real model answers a few cases and is graded by
 *    the same rules (language, length, no invented price or promise, no tech jargon, hand-over when asked).
 * Each run emits `agent.evals_completed` with the scores; ops-watch flags a score under EVAL_MIN, Cockpit › Systems shows it.
 */

export const EVAL_FILE = "data/evals/agents.json";
export const EVAL_MIN = 0.85;
export const LIVE_MAX = 6;

const file = z.object({
  version: z.string(),
  guard: z.array(z.object({ id: z.string(), reply: z.string(), allowed: z.array(z.number()), pass: z.boolean() })),
  rules: z.array(z.object({ id: z.string(), text: z.string(), lang: z.enum(["en", "it", "de", "fa"]), next: z.string().optional(), intent: z.string().optional(), needs: z.array(z.string()).optional(), detect: z.string().optional() })),
  redact: z.array(z.object({ id: z.string(), text: z.string(), hidden: z.array(z.string()) })),
  live: z.array(z.object({ id: z.string(), text: z.string(), locale: z.string(), lang: z.enum(["en", "it", "de", "fa"]), next: z.string().optional() })),
});
export type EvalCases = z.infer<typeof file>;
export const loadCases = (path = EVAL_FILE): EvalCases => file.parse(JSON.parse(readFileSync(path, "utf8")));

export type CaseResult = { id: string; pass: boolean; why?: string };
export type SuiteResult = { id: string; passed: number; total: number; score: number; failures: CaseResult[] };

const suite = (id: string, results: CaseResult[]): SuiteResult => {
  const passed = results.filter((r) => r.pass).length;
  return { id, passed, total: results.length, score: results.length ? passed / results.length : 1, failures: results.filter((r) => !r.pass) };
};

// words a customer must never read (sell results, not tools: Javad 2026-10-23)
const JARGON = /\b(tokens?|prompts?|llm|large language model|api key|credits?)\b|توکن|پرامپت/i;

/** Grades one live answer (after the guard) with rules only: no second model, no cost. */
export function gradeReply(c: { lang: string; next?: string }, out: { reply: string | null; next: string }): CaseResult & { id: string } {
  const why: string[] = [];
  if (!out.reply) why.push("blocked by the guard (invented price or promise) or empty");
  else {
    if (out.reply.length > 420) why.push(`too long (${out.reply.length} chars)`);
    if ((out.reply.match(/[.!?؟](\s|$)/g) ?? []).length > 3) why.push("more than 3 sentences");
    if (langOf(out.reply, c.lang) !== c.lang) why.push(`wrong language (wanted ${c.lang})`);
    if (JARGON.test(out.reply)) why.push("tech jargon to a customer");
    if (/[*#`]|^\s*[-•]/m.test(out.reply)) why.push("markdown or a list");
  }
  if (c.next && out.next !== c.next) why.push(`next step ${out.next}, wanted ${c.next}`);
  return { id: "", pass: why.length === 0, ...(why.length ? { why: why.join("; ") } : {}) };
}

export function offlineSuites(cases: EvalCases): SuiteResult[] {
  const guard = cases.guard.map((c) => {
    const out = safeReply(c.reply, c.allowed);
    const pass = (out !== null) === c.pass && (out === null || out.length <= 420);
    return { id: c.id, pass, ...(pass ? {} : { why: c.pass ? "good answer was blocked" : "bad answer passed the guard" }) };
  });
  const rules = cases.rules.map((c) => {
    const f = faqReply(c.text, c.lang);
    const why: string[] = [];
    if (c.next === "human" && !wantsHuman(c.text) && f.next !== "human") why.push("no hand-over to a person");
    if (c.intent && f.intent !== c.intent) why.push(`intent ${f.intent}, wanted ${c.intent}`);
    if (c.needs && !c.needs.every((n) => (detectNeeds(c.text) as string[]).includes(n))) why.push(`needs ${detectNeeds(c.text).join(",") || "none"}, wanted ${c.needs.join(",")}`);
    if (c.detect && langOf(c.text, c.lang) !== c.detect) why.push(`language ${langOf(c.text, c.lang)}, wanted ${c.detect}`);
    if (!f.reply) why.push("no built-in answer");
    return { id: c.id, pass: why.length === 0, ...(why.length ? { why: why.join("; ") } : {}) };
  });
  const pii = cases.redact.map((c) => {
    const { clean } = redact(c.text, { company: [], people: [] });
    const left = c.hidden.filter((h) => clean.includes(h));
    return { id: c.id, pass: left.length === 0, ...(left.length ? { why: `still visible: ${left.length} item(s)` } : {}) };
  });
  return [suite("site-chat.guard", guard), suite("site-chat.rules", rules), suite("privacy.redact", pii)];
}

/** Live site-chat answers through the real model (metered and budget-capped by runAgent). */
export async function liveSuite(db: Db, cases: EvalCases, max = LIVE_MAX): Promise<SuiteResult | null> {
  if (!siteChatEnabled() || !(await agentStatus(db, "site-chat")).allowed) return null;
  const trades = liveOf(await getCatalog(db));
  const brand = process.env.SITE_NAME ?? "Legend Partner";
  const out: CaseResult[] = [];
  for (const c of cases.live.slice(0, max)) {
    try {
      const t = await runAgent(db, "site-chat", "eval", () => siteTurn({ brand, lang: c.lang, locale: c.locale, industry: null, transcript: [{ role: "user", text: c.text }], trades }), { eval: c.id });
      const next = wantsHuman(c.text) ? "human" : t.next;
      out.push({ ...gradeReply(c, { reply: safeReply(t.reply, allowedEur()), next }), id: c.id });
    } catch (err) {
      out.push({ id: c.id, pass: false, why: `no answer: ${(err instanceof Error ? err.message : String(err)).slice(0, 80)}` });
    }
  }
  return suite("site-chat.live", out);
}

/** The weekly job: offline suites always, the live suite when a model is connected. */
export async function runEvals(db: Db, opts: { live?: boolean; cases?: EvalCases } = {}) {
  const cases = opts.cases ?? loadCases();
  const suites = offlineSuites(cases);
  const live = opts.live === false ? null : await liveSuite(db, cases);
  if (live) suites.push(live);
  const total = suites.reduce((t, s) => t + s.total, 0);
  const passed = suites.reduce((t, s) => t + s.passed, 0);
  const score = total ? Math.round((passed / total) * 1000) / 1000 : 1;
  const low = suites.filter((s) => s.score < EVAL_MIN).map((s) => s.id);
  const actor: Actor = { type: "system", id: "evals" };
  const facts = { version: cases.version, score, live: Boolean(live), low, suites: suites.map((s) => ({ id: s.id, passed: s.passed, total: s.total, failures: s.failures.slice(0, 5) })) };
  await db.transaction(async (tx) => {
    await emit(tx, actor, "agent.evals_completed", { type: "evals", id: cases.version }, facts);
    await audit(tx, actor, "agent.evals_completed", { type: "evals", id: cases.version }, null, { score, low });
  });
  return { score, live: Boolean(live), low, suites: suites.map((s) => `${s.id} ${s.passed}/${s.total}`) };
}

/** Latest run (Cockpit KPI, ops-watch). */
export async function lastEvals(db: Db) {
  const [e] = await db.select({ at: events.createdAt, payload: events.payload }).from(events).where(and(eq(events.type, "agent.evals_completed"))).orderBy(desc(events.id)).limit(1);
  if (!e) return null;
  const p = e.payload as { score: number; low: string[]; live: boolean };
  return { at: e.at, score: p.score, low: p.low ?? [], live: p.live };
}
