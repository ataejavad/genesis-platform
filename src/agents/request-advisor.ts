import { z } from "zod";
import { extractJson, llm } from "@/providers/llm";

/*
 * First answer to a customer request (process map request.in, December 2026 hand-over). Runs only with a model
 * whose terms allow personal data (advisorEnabled in portal-advisor.ts). It may answer only from the customer's
 * own facts it is given; anything else (money, dates not in the facts, changes to work, data deletion) it hands
 * to Javad by setting "resolved": false. Results, not tools: no software or AI words to the customer.
 */
const LANG: Record<string, string> = { it: "Italian", en: "English", fa: "Persian", de: "German" };
const out = z.object({ reply: z.string().min(1).max(1500), resolved: z.boolean() });

export async function requestAnswer(input: { lang: string; company: string; kind: string; text: string; facts: Record<string, unknown> }) {
  const system = `You answer a written request from the customer ${input.company} in ${LANG[input.lang] ?? "English"}, warm and brief (2–4 sentences).
We sell results, not tools: never mention software, AI models, tokens or usage.
Facts you may use (the customer's own data): ${JSON.stringify(input.facts)}.
Set "resolved": true ONLY when these facts fully answer the request (a status question, where to find something, what happens next). Set "resolved": false when it needs a person: money or prices not in the facts, new dates or promises, a change to the work, something broken that must be fixed, data deletion, a complaint. When false, "reply" is a short note for our team (in English) saying what is needed.
Reply with one JSON object only: {"reply": string, "resolved": boolean}`;
  const r = await llm().complete({ maxTokens: 2000, effort: "low", timeoutMs: 30_000, system, messages: [{ role: "user", content: `Request (${input.kind}): ${input.text}` }] });
  if (r.stop === "refusal") throw new Error("refused");
  return out.parse(extractJson(r.text));
}
