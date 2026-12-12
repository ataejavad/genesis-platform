import { z } from "zod";
import { AREAS } from "@/config/persona-modules";
import { ask, extractJson, llmEnabled } from "@/providers/llm";

/*
 * Persona reader (2026-12-12): reads what a customer gives its Persona (its website, a file, pasted text) and SUGGESTS
 * typed facts. Nothing it writes is active until the customer keeps it on the Persona page. A website is public
 * information (may run on a free model tier); the customer's own files and text may hold personal data, so they go to
 * the model only where the provider's terms allow personal data (otherwise the built-in reader in persona-intake.ts).
 */
export const readerEnabled = (personalData: boolean) => llmEnabled({ personalData });

const LANG: Record<string, string> = { it: "Italian", en: "English", fa: "Persian", de: "German" };

/** Fact kinds the reader may suggest: every area except people (people and roles are entered by the company itself). */
export const READ_KINDS = AREAS.filter((a) => a.id !== "people").flatMap((a) => a.kinds);

const factSchema = z.object({
  kind: z.string(),
  title: z.string().min(2).max(300),
  detail: z.string().max(600).nullish(),
  amountEur: z.number().nonnegative().max(1e8).nullish(),
  dueAt: z.string().max(30).nullish(),
  public: z.boolean().nullish(),
});
const readSchema = z.object({ summary: z.string().max(600).nullish(), facts: z.array(factSchema).max(40).default([]) });

export type ReadFact = { kind: string; title: string; detail: string | null; amountEur: number | null; dueAt: Date | null; public: boolean };
export type ReadResult = { summary: string | null; facts: ReadFact[] };

export async function readForPersona(input: { company: string; lang: string; source: "website" | "document"; text: string }): Promise<ReadResult> {
  const system = `You read material about the company "${input.company}" and turn it into short facts for the company's Persona (the digital twin of the company). Write every title and detail in ${LANG[input.lang] ?? "English"}.
Allowed kinds: ${READ_KINDS.join(", ")}. offer = a product or service they sell; customer_type = who they sell to; need = something they look for (suppliers, partners, staff skills); pain = a problem they mention; fact = a plain fact about the company (founded, region, certifications, size); cost/revenue = money with amountEur (per month); contract = a contract with dueAt = the notice or end date (YYYY-MM-DD); supplier, tool, process, goal, decision, deal as named.
Only facts stated in the material: never guess numbers, dates, names or prices. No facts about private persons (no names, emails, phones of people). Max 25 facts, titles under 120 characters.
public = true only for things a company normally says to anyone (offers, customer types, region, certifications, needs it advertises); costs, contracts, suppliers, tools, goals are never public.
Reply with one JSON object only: {"summary": "one or two sentences on what the company does" | null, "facts": [{"kind", "title", "detail", "amountEur", "dueAt", "public"}]}`;
  const text = await ask({ system, messages: [{ role: "user", content: input.text.slice(0, 18000) }], maxTokens: 3000, effort: "low", tier: "light", timeoutMs: 45_000, personalData: input.source === "document" }, "persona read");
  const r = readSchema.parse(extractJson(text));
  const kinds = new Set(READ_KINDS);
  const date = (s: string | null | undefined) => {
    if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
    const d = new Date(`${s.slice(0, 10)}T12:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const secret = new Set(["cost", "revenue", "contract", "supplier", "tool", "goal", "decision", "deal", "process", "pain"]);
  return {
    summary: r.summary?.trim() || null,
    facts: r.facts
      .filter((f) => kinds.has(f.kind))
      .slice(0, 25)
      .map((f) => ({ kind: f.kind, title: f.title.trim().slice(0, 300), detail: f.detail?.trim() || null, amountEur: f.amountEur == null ? null : Math.round(f.amountEur), dueAt: date(f.dueAt), public: Boolean(f.public) && !secret.has(f.kind) })),
  };
}
