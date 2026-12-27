import { extractJson, llm, llmEnabled } from "@/providers/llm";

/*
 * Industry intake (Javad 2026-12-27: "design it so I don't have to type all this"): one plain sentence in any
 * language ("نانوایی، ایتالیا", "panifici in Italia") becomes the fields a new industry × country row needs.
 * The model only proposes; the server checks every NACE code against the taxonomy table and the country against
 * ISO codes before anything is saved. No web search, light model.
 */

export const intakeEnabled = () => llmEnabled();

export type IntakeGuess = {
  /** an existing industry the sentence means, or null for a new one */
  existing: string | null;
  slug: string;
  nace: string[];
  name: Record<string, string>;
  headline: Record<string, string>;
  country: string;
  keywords: string;
};

export async function readIndustrySentence(text: string, known: { slug: string; name: string; nace: string[] }[]): Promise<IntakeGuess> {
  const r = await llm().complete({
    tier: "light",
    maxTokens: 1500,
    messages: [
      {
        role: "user",
        content: `The founder wants to open a new industry page and wrote, in any language: "${text.replace(/"/g, "'").slice(0, 300)}"
It names a trade (industry) and one country.
Industries we already have (reuse one if the sentence means it): ${JSON.stringify(known)}
Reply with one JSON object only:
{"existing": "<slug from the list or null>", "slug": "<lowercase english words joined by -, e.g. bakeries>", "nace": ["<NACE Rev. 2.1 class codes with section letter, e.g. C10.71>"], "name": {"en": "...", "it": "...", "de": "...", "fa": "..."}, "headline": {"en": "<one short line: what we do for firms of this trade>", "it": "..."}, "country": "<ISO 3166-1 alpha-2, e.g. IT>", "keywords": "<regex of words people use for this trade in en|it|de, e.g. bakery|panific|bäcker>"}
If the country is unclear, set "country" to "".`,
      },
    ],
  });
  if (r.stop !== "end") throw new Error("the sentence could not be read");
  const j = extractJson(r.text) as Partial<IntakeGuess>;
  return {
    existing: typeof j.existing === "string" && j.existing ? j.existing : null,
    slug: String(j.slug ?? "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40),
    nace: Array.isArray(j.nace) ? j.nace.map((c) => String(c).trim().toUpperCase()) : [],
    name: (j.name && typeof j.name === "object" ? j.name : {}) as Record<string, string>,
    headline: (j.headline && typeof j.headline === "object" ? j.headline : {}) as Record<string, string>,
    country: String(j.country ?? "").trim().toUpperCase(),
    keywords: String(j.keywords ?? ""),
  };
}
