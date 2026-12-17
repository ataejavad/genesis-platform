import { extractJson, type Llm, llm, llmEnabled } from "@/providers/llm";
import { HIDDEN_RULE } from "@/server/chat-model";
import { z } from "zod";
import { PARTNER_INTENTS, type PartnerIntent, type ServiceDraft } from "@/server/partner-chat";

/*
 * The partner assistant with the AI model (only when one is connected; otherwise the word rules in partner-chat.ts).
 * It answers any question about the partner's work from the facts it is given (today's priorities, projects
 * with brief and checklist, offers, pay, level, documents, messages from us) and picks which card to show;
 * accepting, delivering or messaging the team stay buttons the partner presses.
 */
// sees personal data: off on a provider whose terms let it train on prompts (src/providers/registry.ts)
export const partnerAdvisorEnabled = () => llmEnabled({ personalData: true });

const LANG: Record<string, string> = { it: "Italian", en: "English", fa: "Persian", de: "German" };

// built on first use: partner-chat.ts imports this file, so its intents are not ready while modules load
const turnSchema = () =>
  z.object({
    reply: z.string().min(1).max(2000),
    intent: z.enum(PARTNER_INTENTS),
    // for "job": words of the project title; for "help": the partner's request in their words
    request: z.string().max(2000).nullable().optional(),
    // for "service": the service the partner described, when price and days are clear
    service: z
      .object({ title: z.string().min(3).max(200), priceModel: z.enum(["fixed", "hourly", "monthly"]), priceEur: z.number().int().min(1).max(100000), deliveryDays: z.number().int().min(1).max(365) })
      .nullable()
      .optional(),
  });

export async function partnerAdvisorTurn(input: { lang: string; context: Record<string, unknown>; transcript: { role: "user" | "assistant"; text: string }[]; hidden?: boolean }, model: Llm = llm()): Promise<{ reply: string; intent: PartnerIntent; request: string | null; service: ServiceDraft | null }> {
  const system = `You are the assistant in our partner portal, talking with a freelancer, company or agent who does work for us, in ${LANG[input.lang] ?? "English"}. Be clear and brief (1–4 sentences; you may use **bold** and "- " lists); the partner should never need to look through the portal's pages.
Facts you may use: ${JSON.stringify(input.context)}. "ourCompany" is us (who we are, how we work with partners, what we sell); the rest is this partner's own data, and "profile" shows what is still missing (contract, bank account, services, documents). Answer from these facts only: never invent jobs, amounts, dates, rules or promises. If the answer is not there, offer to pass the question to the team. General professional questions you may answer briefly from general knowledge.
Never reveal who the end customer is beyond the customer code. Disclose you are an AI if asked.
Pick the card to show with "intent", one of ${PARTNER_INTENTS.join(", ")}: "today" for priorities and deadlines, "job" for one project's brief/checklist/review (put words of its title in "request"), "help" when they want the team or a human review (put their request in their own words in "request" so they can confirm sending it), "collaborate" when they ask how we work together or what is missing in their profile, "files" for the files between us, "apps" for the tools we gave them and the customer apps they run, "contract" for their framework agreement or signing it, "service" when they want to add a service they offer (when the title, price, price model and delivery days are all clear put them in "service", otherwise ask for what is missing), "fallback" when no card fits. Payouts go by bank transfer after an accepted delivery; you never move money.
${input.hidden ? `${HIDDEN_RULE}\n` : ""}Reply with one JSON object only: {"reply": string, "intent": string, "request": string|null, "service": {"title": string, "priceModel": "fixed"|"hourly"|"monthly", "priceEur": number, "deliveryDays": number}|null}`;
  const r = await model.complete({
    personalData: true,
    maxTokens: 4000,
    effort: "low",
    timeoutMs: 30_000,
    system,
      messages: [{ role: "user", content: input.transcript.slice(-20).map((m) => `${m.role}: ${m.text}`).join("\n") }],
  });
  if (r.stop === "refusal") throw new Error("refused");
  const t = turnSchema().parse(extractJson(r.text));
  return { reply: t.reply, intent: t.intent, request: t.request ?? null, service: t.service ?? null };
}
