import { z } from "zod";
import { BRAND_VOICE } from "@/config/brand";
import { FUTURE, type FutureAxis } from "@/config/future";
import { ask, extractJson, llmEnabled } from "@/providers/llm";

/*
 * Future writer (Javad 2026-12-13): one English future-research piece every two weeks for Insights › Future research.
 * A trend, tied to a company's decisions: what is already measurable, a plausible picture in 2030 (clearly a scenario),
 * what it means for a small or mid-sized company, and three steps to take now. Every figure comes from a named source
 * found with web search; nothing is invented. Our own marketing text, no personal data, so the free model tier is fine.
 * Javad approves the English piece (content approval, phone buttons); translations of an approved piece publish by themselves.
 */

export const futureWriterEnabled = () => llmEnabled({ webSearch: true });

const source = z.object({ name: z.string().min(2).max(120), title: z.string().min(3).max(240), url: z.url().max(500).refine((u) => u.startsWith("https://"), "https only"), date: z.string().max(20).optional() });
export const futureDocSchema = z.object({
  axis: z.enum(["work", "business", "commerce", "autonomous", "people"]),
  horizon: z.number().int().min(2026).max(2040),
  /** the industry this piece speaks to (catalogue slug) or null for every company */
  industry: z.string().max(60).nullish(),
  lead: z.string().min(60).max(600),
  /** what is already measurable today, each with the index of its source */
  signals: z.array(z.object({ text: z.string().min(30).max(500), source: z.number().int().min(0) })).min(2).max(5),
  /** the plausible picture at the horizon, 2–4 short paragraphs */
  scenario: z.array(z.string().min(40).max(900)).min(1).max(4),
  /** what it means for a company */
  impact: z.array(z.object({ t: z.string().min(3).max(120), d: z.string().min(20).max(500) })).min(2).max(4),
  /** three steps to take this quarter */
  actions: z.array(z.object({ t: z.string().min(3).max(120), d: z.string().min(20).max(500) })).length(3),
  sources: z.array(source).min(2).max(8),
});
export type FutureDoc = z.infer<typeof futureDocSchema>;

export const futurePieceSchema = z.object({
  slug: z.string().min(5).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(10).max(110),
  summary: z.string().min(40).max(300),
  doc: futureDocSchema,
});
export type FuturePiece = z.infer<typeof futurePieceSchema>;

export type FutureInput = {
  today: string;
  brand: string;
  axis: FutureAxis;
  /** the industry the company focuses on now (catalogue), for "your industry in 2030" */
  focus: { industry: string; country: string; name: string } | null;
  /** titles already published or drafted: do not repeat */
  used: string[];
  /** titles Javad rejected, with his note */
  rejected: { title: string; note: string | null }[];
};

const AXIS: Record<FutureAxis, string> = {
  commerce: "agentic commerce: AI agents that search, compare, negotiate and buy for consumers and companies (buyer agents, agent-readable catalogues, agent payments)",
  autonomous: "autonomous companies: which decisions and processes a company hands to software by the horizon, which stay with people, how control and accountability work",
  work: "the future of work: roles, skills, hiring and team size as AI takes over routine tasks",
  business: "the future of business: business models, pricing, distribution and competition reshaped by AI",
  people: "people and technology: trust, regulation (e.g. the EU AI Act), and how customers and employees deal with machines",
};

export const futurePrompt = (i: FutureInput) => `You write one piece of future research for the website of ${i.brand}, a small EU company that helps small and
mid-sized companies get problems solved and pays attention to results. Today is ${i.today}. Horizon: ${FUTURE.horizon}.
Research area: ${AXIS[i.axis]}.
${i.focus ? `Make it concrete for ${i.focus.name} in ${i.focus.country} where the evidence allows ("your industry in ${FUTURE.horizon} and what to do now"); otherwise for small and mid-sized companies in Europe.` : "Audience: owners of small and mid-sized companies in Europe."}

${BRAND_VOICE}
Exception for this research section: naming technologies (AI, AI agents, agentic commerce) is fine, because the reader searches for them.

Method (this is research, not marketing):
- Use web search. Base every signal on a named, recent source (research institute, consultancy study, statistics office, regulator,
  EU institution). Give each source's https URL exactly as found, its publisher, title and date. Never invent a source, URL or number.
- signals: 2–5 things already measurable today, each with the index of its source in "sources" (0-based). Quote numbers as the source states them.
- scenario: a plausible picture in ${FUTURE.horizon} in 2–4 short paragraphs, written as a scenario ("is likely", "could"), not as certainty.
  Sober and realistic: name limits and risks too. No science fiction, no utopia, no doom.
- impact: 2–4 consequences for a small or mid-sized company (revenue, profit, risk, how the owner works).
- actions: exactly three steps a company can take this quarter, concrete and cheap to start.
- title: under 90 characters, contains the searched phrase of the area (e.g. "future of work", "agentic commerce", "AI trends ${FUTURE.horizon}") and a concrete angle.
- summary: one or two sentences for search results. slug: lowercase words with hyphens.
- Plain professional English, short sentences, no hype words, no emojis, no mention of ${i.brand}'s services.

Already published or drafted, choose a different angle: ${i.used.join(" | ") || "none"}
Rejected before by the editor, avoid what made them weak: ${i.rejected.map((r) => `"${r.title}"${r.note ? ` (note: ${r.note})` : ""}`).join("; ") || "none"}

Reply with one JSON object in a \`\`\`json block and nothing after it:
{"slug","title","summary","doc":{"axis":"${i.axis}","horizon":${FUTURE.horizon},"industry":${i.focus ? `"${i.focus.industry}"` : "null"},"lead","signals":[{"text","source"}],"scenario":["…"],"impact":[{"t","d"}],"actions":[{"t","d"}],"sources":[{"name","title","url","date"}]}}`;

/** Every signal points at a source that exists; the axis is the one asked for. */
export function checkPiece(p: FuturePiece, axis: FutureAxis): FuturePiece {
  if (p.doc.axis !== axis) throw new Error(`future piece is about ${p.doc.axis}, asked for ${axis}`);
  const bad = p.doc.signals.find((s) => s.source >= p.doc.sources.length);
  if (bad) throw new Error("future piece: a signal names a source that is not listed");
  return p;
}

export async function writeFuture(input: FutureInput): Promise<FuturePiece> {
  const text = await ask({ tier: "deep", maxTokens: 12000, webSearch: { maxUses: 8 }, timeoutMs: 90_000, messages: [{ role: "user", content: futurePrompt(input) }] }, "future piece");
  return checkPiece(futurePieceSchema.parse(extractJson(text, "{")), input.axis);
}
