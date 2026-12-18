import { createHash } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { agentRuns, visitors } from "@/db/schema";
import { allowedEur, siteChatEnabled, siteTurn } from "@/agents/site-chat";
import { LOCALES, isLocale } from "@/config/locales";
import { pick, products } from "@/mock/site";
import { detectIndustry, liveOf } from "@/lib/catalog";
import { getCatalog } from "./catalog";
import { detectNeeds, discoverStep, faqReply, langOf, needReply, safeReply, solutionsFor, wantsHuman, type Next } from "@/lib/site-chat-rules";
import type { Actor } from "./actor";
import { agentStatus, runAgent } from "./agents";
import { AppError } from "./errors";
import { audit, emit } from "./events";
import { insertLead } from "./leads";
import { redact } from "./redact";

/*
 * Free conversation in the corner "Ask us" chat (Javad 2026-12-11). Every turn gets a short answer:
 *  - from the AI model when one is connected, within caps (per visitor per hour, whole site per day, monthly € budget),
 *  - otherwise from the built-in answers (site-chat-rules), so the chat never goes silent.
 * Personal details are removed before the text reaches the model. What the chat learns (needs, trade) is emitted as
 * `site_chat.need` on the anonymous visitor id; the visitor record folds it in (personalization, cookie lp_vid).
 * "Talk to a person" becomes a lead with consent + a Telegram alert to Javad (`site_chat.human_requested`).
 */

export const PER_VISITOR_HOUR = Number(process.env.SITE_CHAT_PER_HOUR ?? 20);
export const PER_DAY = Number(process.env.SITE_CHAT_PER_DAY ?? 400);

export const turnInput = z.object({
  locale: z.string().max(10),
  page: z.string().max(200).optional(),
  industry: z.string().max(60).nullable().default(null),
  // the check question shown as chips right now, when the visitor typed something else
  question: z.string().max(300).optional(),
  // hero smart box: when the visitor is vague, ask short diagnostic questions with answer buttons
  discover: z.boolean().default(false),
  entrance: z.enum(["corner", "hero"]).default("corner"),
  transcript: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).min(1).max(80),
});

export type TurnResult = { reply: string; next: Next; solution: string | null; industry: string | null; needs: string[]; by: "ai" | "rules"; options: string[] };

const clean = (t: string) => redact(t, { company: [], people: [] }).clean;
export const whoHash = (ip: string | null, visitor: string | null) => createHash("sha256").update(visitor && visitor !== "anonymous" ? `v:${visitor}` : `ip:${ip ?? "?"}`).digest("hex").slice(0, 16);

async function underCaps(db: Db, who: string, now: Date) {
  const hour = new Date(now.getTime() - 36e5);
  const day = new Date(now.getTime() - 864e5);
  const [mine] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, "site-chat"), gte(agentRuns.createdAt, hour), sql`${agentRuns.meta}->>'who' = ${who}`));
  if (mine.n >= PER_VISITOR_HOUR) return false;
  const [all] = await db.select({ n: count() }).from(agentRuns).where(and(eq(agentRuns.agent, "site-chat"), gte(agentRuns.createdAt, day)));
  return all.n < PER_DAY;
}

export async function siteChatTurn(db: Db, raw: unknown, ctx: { brand: string; visitor: string | null; ip: string | null; now?: Date }): Promise<TurnResult> {
  const p = turnInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const body = p.data;
  const locale = isLocale(body.locale) ? body.locale : "en-gb";
  const { lang: pageLang, country } = LOCALES[locale];
  const last = [...body.transcript].reverse().find((m) => m.role === "user")?.text ?? "";
  const lang = langOf(last, pageLang);
  const who = whoHash(ctx.ip, ctx.visitor);
  const now = ctx.now ?? new Date();
  const liveIndustries = liveOf(await getCatalog(db));
  const userTexts = body.transcript.filter((m) => m.role === "user").map((m) => m.text);
  // the trade may have been named earlier in the conversation (e.g. an answer to the sector question)
  const industry0 = (body.industry && liveIndustries.some((i) => i.slug === body.industry) ? body.industry : null) ?? (body.discover ? (detectIndustry(userTexts.join(" "), liveIndustries) ?? null) : null);

  let turn: Omit<TurnResult, "by"> | null = null;
  if (siteChatEnabled() && (await agentStatus(db, "site-chat")).allowed && (await underCaps(db, who, now))) {
    // only the last turns, without emails, phones, tax ids, links or addresses
    const transcript = body.transcript.slice(-12).map((m) => ({ role: m.role, text: clean(m.text).slice(0, 600) }));
    const t = await runAgent(db, "site-chat", "turn", () => siteTurn({ brand: ctx.brand, lang, locale, page: body.page, industry: industry0, question: body.question, discover: body.discover, transcript, trades: liveIndustries }), { who }).catch(() => null);
    const reply = t ? safeReply(t.reply, allowedEur()) : null;
    if (t && reply) turn = { ...t, reply };
  }
  const by: TurnResult["by"] = turn ? "ai" : "rules";
  if (!turn) {
    const f = faqReply(last, lang);
    const need = detectNeeds(last)[0];
    const step = body.discover && ["other", "hello", "where"].includes(f.intent) && !need
      ? discoverStep({ lang, userTexts, assistantTexts: body.transcript.filter((m) => m.role === "assistant").map((m) => m.text), industryKnown: !!industry0, trades: liveIndustries.map((i) => pick(i.name, locale)) })
      : null;
    // a problem we sell a solution for: point to it, without numbers we cannot source
    const sol = need && f.intent === "other" ? solutionsFor[need].find((s) => products.some((p) => p.slug === s && (!industry0 || p.industries.includes(industry0)))) : undefined;
    turn = step
      ? { reply: step.reply, next: "none", solution: null, industry: null, needs: [], options: step.options }
      : sol ? { reply: needReply(lang), next: "solution", solution: sol, industry: null, needs: [], options: [] } : { reply: f.reply, next: f.next, solution: null, industry: null, needs: [], options: [] };
  }
  if (wantsHuman(last)) turn.next = "human";
  const needs = [...new Set([...detectNeeds(last), ...turn.needs])];
  const industry = detectIndustry(last, liveIndustries) ?? turn.industry ?? industry0;
  const result = { ...turn, needs, industry, by };

  // What the chat learned goes to the visitor record (no chat text, no personal data).
  if (needs.length || (industry && industry !== industry0)) {
    const actor: Actor = { type: "system", id: "site-chat" };
    const subject = { type: "visitor", id: ctx.visitor || "anonymous" };
    const facts = { needs, industry, country, locale, page: body.page ?? null, by, entrance: body.entrance };
    await db.transaction(async (tx) => {
      await emit(tx, actor, "site_chat.need", subject, facts);
      await audit(tx, actor, "site_chat.need", subject, null, facts);
      // Fold into the visitor record, only when one exists (consent is decided in src/server/visitor.ts; never create one here).
      if (ctx.visitor && /^[0-9a-f-]{36}$/i.test(ctx.visitor))
        await tx
          .update(visitors)
          .set({ needs: sql`(select coalesce(array_agg(distinct n), '{}') from unnest(${visitors.needs} || ${sql.param(needs)}::text[]) n)`, industry: sql`coalesce(${visitors.industry}, ${industry})` })
          .where(eq(visitors.id, ctx.visitor));
    });
  }
  return result;
}

export const humanInput = z.object({
  email: z.email().max(200),
  locale: z.string().max(10),
  industry: z.string().max(60).nullable().default(null),
  needs: z.array(z.string().max(20)).max(6).default([]),
  consent: z.literal(true),
  consentText: z.string().min(10).max(1000),
  website: z.string().max(0).optional(),
});

/** "Talk to a person": the visitor leaves an email with consent; a lead is stored and Javad is told at once. */
export async function requestHuman(db: Db, actor: Actor, raw: unknown, visitor: string | null) {
  const p = humanInput.safeParse(raw);
  if (!p.success) throw new AppError(400, "invalid", p.error.issues[0]?.message ?? "invalid input");
  const b = p.data;
  const locale = isLocale(b.locale) ? b.locale : "en-gb";
  const industry = b.industry && liveOf(await getCatalog(db)).some((i) => i.slug === b.industry) ? b.industry : "general";
  const needs = b.needs.filter((n) => /^[a-z]+$/.test(n));
  return db.transaction(async (tx) => {
    const lead = await insertLead(tx, actor, { email: b.email, industry, country: LOCALES[locale].country, locale, hook: needs.includes("consulting") ? "consulting" : "chat-human", tags: needs, consent: true, consentText: b.consentText, website: b.website });
    const facts = { leadId: lead.id, industry, country: LOCALES[locale].country, locale, needs, visitor: visitor || "anonymous" };
    await emit(tx, actor, "site_chat.human_requested", { type: "lead", id: lead.id }, facts);
    await audit(tx, actor, "site_chat.human_requested", { type: "lead", id: lead.id }, null, facts);
    return { ok: true };
  });
}
