import { extractJson, type Llm, llm, llmEnabled } from "@/providers/llm";
import { z } from "zod";
import { INTENTS, type Intent } from "@/server/portal-chat";
import { HIDDEN_RULE } from "@/server/chat-model";

/*
 * The dashboard advisor with the AI model (only when one is connected; otherwise the word rules in portal-chat.ts).
 * Claude writes the sentence and chooses which approved card to show; the card data always comes from the
 * database, and anything that changes something stays a confirm card the customer presses. It never quotes a
 * number that is not in the context it was given.
 */
// Which model answers (and whether personal details are hidden first) is src/server/chat-model.ts#chatAi; this is the
// plain check for callers without a database (a connected provider that may see personal data).
export const advisorEnabled = () => llmEnabled({ personalData: true });

const LANG: Record<string, string> = { it: "Italian", en: "English", fa: "Persian", de: "German" };

const turnSchema = z.object({
  reply: z.string().min(1).max(1500),
  intent: z.enum(INTENTS),
  // the customer's problem or request in their words, when intent is problem or support and it is clear
  request: z.string().max(2000).nullable().optional(),
  // plain facts the customer just stated about their own company (added to its Persona by risk: src/server/brain.ts)
  facts: z.array(z.object({ kind: z.string().max(40), title: z.string().max(300) })).max(5).nullable().optional(),
});
export type AdvisorTurn = { reply: string; intent: Intent; request: string | null; facts: { kind: string; title: string }[] };

export async function advisorTurn(input: { lang: string; company: string; context: Record<string, unknown>; transcript: { role: "user" | "assistant"; text: string }[]; hidden?: boolean }, model: Llm = llm()): Promise<AdvisorTurn> {
  const system = `You are the advisor in the customer dashboard of ${input.company}, in ${LANG[input.lang] ?? "English"}. Be warm and brief (1–3 sentences; up to 6 short lines when they ask how something works). You may use **bold** and "- " lists.
We sell results, not tools: talk about calls answered, quotes sent, jobs won, hours and € back, never about software, AI models, tokens or usage.
Facts you may use: ${JSON.stringify(input.context)}. "ourCompany" is us (who we are, how we work, what we offer with prices): answer questions about us, our services, contracts, payments and how working together goes from it. Everything else is the customer's own data. "persona" is the company's Persona (its digital twin): the facts the company itself kept about its offers, customers, costs, contracts and deadlines, suppliers, tools, goals and people; answer questions about the company from it. Never invent numbers, prices, dates or promises outside these facts; for anything else about us or them, offer to pass it to the team. General business questions (how something works, what a term means, how other companies handle it) you may answer briefly from general knowledge, without numbers you cannot source, and then connect it to what we can do.
Pick the card to show with "intent": one of ${INTENTS.join(", ")}. Use "cancel" only when they clearly want to end a monthly service (the card asks why and shows the notice); "complaint" when they are unhappy with work. Use "company" when they ask about their company's Persona, the digital twin of their company (costs, contracts, deadlines, suppliers, people) or want to add something to it. Use "files" when they ask for the files between us or what they sent us, "apps" when they ask for their apps, dashboards, forms or tools we built for them (to open one or ask for a change), "share" when they want to give an outside provider (a finance firm analysing their accounts, a bank, an insurer, a consultant) access to part of their data, or ask who can see their data (the card lets them tick what, for how long, and gives the provider one private read-only link; they can stop it any time; you never ask for passwords), "contract" for their contract or signing it, "billing" for invoices, payments and how to pay (the card shows bank details; you never take or move money), "about" when they ask who we are or what we can do for them. Use "materials" when they ask what we need from them or want to send information or files for a project. Use "problem" when they describe something that costs them time or money, "support" when something we deliver does not work; then put their request in their own words in "request" so they can confirm sending it to the team. Disclose you are an AI if asked.
${input.hidden ? `${HIDDEN_RULE}\n` : ""}"facts": up to 3 plain facts the customer has just stated about their OWN company in their last message (not about us, not guesses), each {"kind": one of offer, customer_type, supplier, cost, contract, tool, goal, process, fact, "title": short, in their language, e.g. "Energy supplier: Enel"}; [] when none.
Reply with one JSON object only: {"reply": string, "intent": string, "request": string|null, "facts": [{"kind": string, "title": string}]}`;
  const r = await model.complete({
    personalData: true,
    maxTokens: 4000,
    effort: "low",
    timeoutMs: 30_000,
    system,
      messages: [{ role: "user", content: input.transcript.slice(-20).map((m) => `${m.role}: ${m.text}`).join("\n") }],
  });
  if (r.stop === "refusal") throw new Error("refused");
  const t = turnSchema.parse(extractJson(r.text));
  return { reply: t.reply, intent: t.intent, request: t.request ?? null, facts: t.facts ?? [] };
}
