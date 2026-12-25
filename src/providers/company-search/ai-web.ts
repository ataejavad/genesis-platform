import { z } from "zod";
import { type CompanySearch, NOT_A_COMPANY_SITE, type Place } from ".";
import { extractJson } from "../llm";
import type { LlmRequest, LlmResult } from "../llm/types";

/**
 * AI web search: the active AI model (LLM_PROVIDER, with its own web search: Gemini's Google search or Claude's) looks
 * for firms of a kind in a place and names each with its website and why. Free with the Gemini free tier. A model can
 * invent firms, so only entries with a real-looking website of their own are kept, and the reason says to check it.
 */
const schema = z.object({ companies: z.array(z.object({ name: z.string().min(2).max(120), website: z.string().max(200).optional().nullable(), city: z.string().max(80).optional().nullable(), why: z.string().max(240).optional().nullable() })).max(30) });

export function aiWebSearch(complete: (req: LlmRequest) => Promise<LlmResult>): CompanySearch {
  return {
    provider: "ai-web",
    source: "ai",
    queries: 2,
    eurPerResult: 0,
    async search({ term, region, country, max }) {
      const where = [region, country].filter(Boolean).join(", ");
      const out = await complete({
        maxTokens: 2000,
        tier: "light",
        timeoutMs: 60_000,
        webSearch: { maxUses: 3 },
        messages: [{ role: "user", content: `Search the web for up to ${max} real, currently active companies in ${where} that match: "${term}".
Only companies you found in search results, each with its own website (not a directory, marketplace or social page).
For each: name, website (https://...), city, why (one short sentence: what on the web shows it matches).
Reply with one JSON object only: {"companies":[{"name":string,"website":string,"city":string,"why":string}]}` }],
      });
      const r = schema.parse(extractJson(out.text));
      const places: Place[] = [];
      for (const c of r.companies) {
        let host: string | null = null;
        try {
          host = c.website ? new URL(c.website.startsWith("http") ? c.website : `https://${c.website}`).hostname.replace(/^www\./, "") : null;
        } catch {
          host = null;
        }
        if (!host || !host.includes(".") || NOT_A_COMPANY_SITE.test(`.${host}`)) continue;
        places.push({ name: c.name.trim(), website: `https://${host}`, city: c.city ?? undefined, region: region || undefined, source: "ai", note: c.why ?? undefined });
        if (places.length >= max) break;
      }
      return places;
    },
  };
}
