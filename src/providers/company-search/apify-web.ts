import { type CompanySearch, NOT_A_COMPANY_SITE, type Place } from ".";

/**
 * Google web results through Apify's Google Search actor (same APIFY_TOKEN as the map). Finds firms that the map does
 * not list well: manufacturers, distributors, firms without a shop front. One results page costs about $0.0035.
 */
const LANG: Record<string, string> = { IT: "it", DE: "de", AT: "de", CH: "de", FR: "fr", ES: "es", NL: "nl", PL: "pl" };

export function companyName(title: string) {
  const first = title.split(/\s+[|\-–—:·]\s+/)[0]?.trim() ?? title;
  return first.replace(/^(home|homepage|benvenuti|willkommen|welcome)\s*[-|:]?\s*/i, "").trim() || title.trim();
}

export function apifyWeb(token: string, fetchImpl: typeof fetch = fetch): CompanySearch {
  return {
    provider: "apify-web",
    source: "web",
    queries: 3,
    eurPerResult: 0.0005,
    async search({ term, region, country, max }) {
      const res = await fetchImpl(`https://api.apify.com/v2/acts/apify~google-search-scraper/run-sync-get-dataset-items?token=${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ queries: [term, region].filter(Boolean).join(" "), resultsPerPage: Math.min(20, Math.max(10, max * 2)), maxPagesPerQuery: 1, countryCode: country.toLowerCase(), languageCode: LANG[country] ?? "en", mobileResults: false }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) throw new Error(`apify web ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const pages = (await res.json()) as { organicResults?: { title?: string; url?: string; description?: string }[] }[];
      const seen = new Set<string>();
      const out: Place[] = [];
      for (const r of pages.flatMap((p) => p.organicResults ?? [])) {
        if (!r.url || !r.title) continue;
        let host: string;
        try {
          host = new URL(r.url).hostname.replace(/^www\./, "");
        } catch {
          continue;
        }
        if (NOT_A_COMPANY_SITE.test(`.${host}`) || seen.has(host)) continue;
        seen.add(host);
        out.push({ name: companyName(r.title), website: `https://${host}`, region: region || undefined, source: "web", sourceUrl: r.url, note: r.description?.slice(0, 240) });
        if (out.length >= max) break;
      }
      return out;
    },
  };
}
