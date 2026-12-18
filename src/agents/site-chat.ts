import { z } from "zod";
import { extractJson, llm, llmEnabled } from "@/providers/llm";
import { freeTools, pick, products } from "@/mock/site";
import { NEEDS, type Next } from "@/lib/site-chat-rules";
import { transformationCopy } from "@/config/transformation-copy";
import { scoutingCopy } from "@/config/scouting-copy";
import { consultingCopy } from "@/config/consulting-copy";
import { customCopy } from "@/config/custom-copy";
import { buySellCopy } from "@/config/buy-sell-copy";
import { structureCopy } from "@/config/structure-copy";
import { PATH } from "@/config/path";

/*
 * The corner "Ask us" chat on every public page (Javad 2026-12-11): visitors can type anything, not only the option
 * chips, and get a SHORT answer from our own catalogue. It never sees personal data: the server removes emails,
 * phones, tax ids and links before the text leaves us, so it may run on a free model tier (free-first). The model
 * only writes the reply; needs, prices and the next step are checked by src/lib/site-chat-rules.ts.
 */
export const siteChatEnabled = () => llmEnabled();

const LANG: Record<string, string> = { it: "Italian", en: "English", fa: "Persian", de: "German" };

export const siteTurnSchema = z.object({
  reply: z.string().min(1).max(1500),
  needs: z.array(z.string()).max(6).default([]),
  industry: z.string().nullable().default(null),
  next: z.enum(["check", "human", "solution", "none"]).default("none"),
  solution: z.string().nullable().default(null),
  options: z.array(z.string().max(60)).max(5).default([]),
});
export type SiteTurn = { reply: string; needs: string[]; industry: string | null; next: Next; solution: string | null; options: string[] };

/** What the chat may talk about: our catalogue, free tools and live trades, in the page language. */
export type Trade = { slug: string; name: Parameters<typeof pick>[0] };

/** What the chat may talk about: our catalogue, free tools and live trades (catalogue rows), in the page language. */
export function catalogue(locale: string, trades: Trade[]) {
  return {
    trades: trades.map((i) => ({ slug: i.slug, name: pick(i.name, locale) })),
    solutions: products.map((p) => ({ slug: p.slug, name: pick(p.name, locale), trades: p.industries, solves: pick(p.kind, locale), fromEurPerMonth: p.plans[0]?.price })),
    freeTools: freeTools.map((t) => pick(t.name, locale)),
    // Two service groups (Javad 2026-12-13): single solutions (above) and the AI transformation path L0–L5 (`levels`)
    services: [
      { name: transformationCopy(locale).meta.title, what: transformationCopy(locale).meta.description, page: `/${locale}/transformation` },
      { name: scoutingCopy(locale).meta.title, what: scoutingCopy(locale).meta.description, page: `/${locale}/technology-scouting`, fromEurPerMonth: 149 },
      // AI consulting & diagnosis (Javad 2026-12-18): free 30-min talk, fixed-price diagnosis (credited), AI training; prices not published
      { name: consultingCopy(locale).meta.title, what: consultingCopy(locale).meta.description, page: `/${locale}/consulting` },
      // + the dedicated solution for problems we do not list (Javad 2026-12-12): answer within one working day
      { name: customCopy(locale).title, what: customCopy(locale).sub, page: `/${locale}/transformation#custom` },
      // one cost service (2026-12-13): "Buy smarter" is the only cost-cutting offer; paid from verified savings
      { name: buySellCopy(locale).buyer.title, what: buySellCopy(locale).buyer.outcome, page: `/${locale}/buy-sell`, status: buySellCopy(locale).buyer.status },
      // Persona (Javad 2026-12-13): level 5 of the path, fixed monthly fee, NEVER free; the free entry is the check-up + company file
      { name: "Persona", what: structureCopy(locale).persona.final.sub, page: `/${locale}/persona`, level: "L5 (paid)" },
    ],
    // the path: L0 free check-up … L5 Persona (paid); a level = share of the 12 core processes that run on their own
    levels: PATH.map((l) => ({ level: l.level, name: pick(l.name, locale), free: Boolean(l.free), recommended: Boolean(l.recommended), workAutomated: l.share, owner: pick(l.owner, locale), duration: pick(l.duration, locale), doneWhen: pick(l.exit, locale) })),
  };
}

/** Prices the chat may name: the catalogue's "from €" per month, nothing else. */
export const allowedEur = () => [...new Set(products.flatMap((p) => p.plans.map((x) => x.price)))];

export async function siteTurn(input: { brand: string; lang: string; locale: string; page?: string; industry: string | null; question?: string; discover?: boolean; transcript: { role: "user" | "assistant"; text: string }[]; trades: Trade[] }): Promise<SiteTurn> {
  const cat = catalogue(input.locale, input.trades);
  const system = `You are the website assistant of ${input.brand}, an AI (say so if asked). We find, set up and run whatever best solves one concrete problem of a small firm (calls, quotes, paperwork, deadlines, tenders) for a fixed monthly fee; we sell results, never "AI tools" or tokens.
Visitors may ask anything. Answer in the language of the visitor's LAST message (page language: ${LANG[input.lang] ?? "English"}).
Write like a senior, courteous consultant: polished, native-level wording with correct grammar and punctuation, no slang, no exclamation marks, no emojis. Italian: "tu" form; German: "Sie" form; Persian: formal written Persian.
Keep it SHORT: 1-2 sentences, at most 300 characters, plain text, no lists, no markdown.
Answer only from this catalogue and these facts: ${JSON.stringify(cat)}. If the answer is not in it, say briefly you are not sure and offer the free 60-second check or a person from our team. Off-topic questions: one friendly line, then steer back to their business.
Never invent numbers, results, customers or dates; never give a price except a catalogue "from €" per month; never promise contracts, guarantees, legal or tax advice. Do not ask for personal data.
${input.question ? `The visitor was in the middle of this question of our check (its options are shown as buttons): "${input.question}". After answering, gently invite them to pick an option.` : ""}
${input.discover ? `The visitor wrote in the main box of our home page. If their problem is vague, help them discover it: ask ONE short diagnostic question at a time (their sector, then where they lose the most time or money, then what happens today), with 2-4 short answer options in "options"; at most 3 questions in the whole conversation. As soon as the real problem is clear, name it in plain words, point to the matching catalogue solution (next="solution") and offer that our team sets it up.` : ""}
Visitor's trade so far: ${input.industry ?? "unknown"}. Page: ${input.page ?? "/"}.
Reply with one JSON object only: {"reply": string, "needs": subset of ${JSON.stringify(NEEDS)}, "industry": trade slug or null, "next": "check" | "human" | "solution" | "none", "solution": solution slug or null, "options": short answer buttons for your question, or []}. next="human" when they want a person; "solution" when one catalogue solution clearly fits; "check" when the check would help them.`;
  const r = await llm().complete({
    maxTokens: 1200,
    effort: "low",
    timeoutMs: 20_000,
    system,
    messages: [{ role: "user", content: input.transcript.map((m) => `${m.role === "user" ? "visitor" : "assistant"}: ${m.text}`).join("\n") }],
  });
  if (r.stop === "refusal") throw new Error("refused");
  const t = siteTurnSchema.parse(extractJson(r.text));
  // Only known needs, trades and solutions pass; everything else from the model is dropped.
  return {
    reply: t.reply,
    needs: t.needs.filter((n) => (NEEDS as string[]).includes(n)),
    industry: t.industry && cat.trades.some((x) => x.slug === t.industry) ? t.industry : null,
    next: t.next,
    solution: t.solution && products.some((p) => p.slug === t.solution) ? t.solution : null,
    options: input.discover ? t.options.map((o) => o.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 4) : [],
  };
}
