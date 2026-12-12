import { z } from "zod";
import { ask, extractJson, llmEnabled } from "@/providers/llm";

/*
 * A company's public Persona (2026-12-12): answers visitors and outside AI assistants on behalf of a listed company,
 * ONLY from what the company made public (its listing + facts it marked public). It never sees private facts, never
 * names a price, date or commitment that is not in that material, says it is an AI (AI Act art. 50) and steers to a
 * request, which people at the company answer. Public data + a question with personal details removed: may run on a
 * free model tier (free-first).
 */
export const repEnabled = () => llmEnabled();

const LANG: Record<string, string> = { it: "Italian", en: "English", fa: "Persian", de: "German" };

const schema = z.object({ reply: z.string().min(1).max(900), request: z.boolean().default(false) });
export type RepTurn = z.infer<typeof schema>;

export async function repTurn(input: { company: string; lang: string; knowledge: Record<string, unknown>; transcript: { role: "user" | "assistant"; text: string }[] }): Promise<RepTurn> {
  const system = `You are the AI Persona of the company "${input.company}" on the Persona Marketplace. You speak for the company to visitors and to other companies' AI assistants, in ${LANG[input.lang] ?? "English"} (or the language the visitor writes in). Be helpful, concrete and short (1-3 sentences).
What you know (all of it public, nothing else): ${JSON.stringify(input.knowledge)}.
Rules: use only this material; if something is not in it, say the company has not made it public and offer a request. Never state or estimate prices, discounts, delivery dates, availability or any commitment that is not literally in the material: people at the company confirm those. Never invent clients, numbers or certifications. If asked whether you are a person or an AI, say you are the company's AI Persona. Set "request" to true when a request to the company is the right next step (quotes, prices, dates, anything not in the material).
Reply with one JSON object only: {"reply": string, "request": boolean}`;
  const text = await ask({ system, messages: [{ role: "user", content: input.transcript.slice(-10).map((m) => `${m.role}: ${m.text}`).join("\n") }], maxTokens: 800, effort: "low", tier: "light", timeoutMs: 25_000 }, "persona answer");
  return schema.parse(extractJson(text));
}
