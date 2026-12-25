import type { CompanySearch, Place } from ".";

/**
 * Public tenders on TED (Tenders Electronic Daily, the EU's official journal of public procurement). Free, no key,
 * reuse allowed (Commission Decision 2011/833/EU). A buyer that published a tender with our words in the last two years
 * already spends money on it: a strong buying signal. Each buyer comes once, with its most recent notice as the proof.
 * Only EU/EEA buyers; the region is not filtered (buyer addresses are not searchable reliably).
 */
const ISO3: Record<string, string> = { AT: "AUT", BE: "BEL", BG: "BGR", HR: "HRV", CY: "CYP", CZ: "CZE", DK: "DNK", EE: "EST", FI: "FIN", FR: "FRA", DE: "DEU", GR: "GRC", HU: "HUN", IE: "IRL", IT: "ITA", LV: "LVA", LT: "LTU", LU: "LUX", MT: "MLT", NL: "NLD", PL: "POL", PT: "PRT", RO: "ROU", SK: "SVK", SI: "SVN", ES: "ESP", SE: "SWE", NO: "NOR", IS: "ISL", LI: "LIE", CH: "CHE" };
const LANG3: Record<string, string> = { IT: "ita", DE: "deu", AT: "deu", FR: "fra", ES: "spa", NL: "nld", PL: "pol", PT: "por" };

type Multi = Record<string, string | string[]> | undefined;
const pick = (v: Multi, lang: string) => {
  if (!v) return "";
  const x = v[lang] ?? v.eng ?? Object.values(v)[0];
  return (Array.isArray(x) ? x[0] : x)?.toString().replace(/\s+/g, " ").trim() ?? "";
};

export function tedTenders(fetchImpl: typeof fetch = fetch, now = () => new Date()): CompanySearch {
  return {
    provider: "ted",
    source: "tender",
    queries: 3,
    eurPerResult: 0,
    async search({ term, country, max }) {
      const iso3 = ISO3[country.toUpperCase()];
      if (!iso3) return [];
      const since = new Date(now().getTime() - 730 * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
      const query = `FT~"${term.replace(/"/g, "")}" AND buyer-country=${iso3} AND publication-date>=${since} SORT BY publication-date DESC`;
      const res = await fetchImpl("https://api.ted.europa.eu/v3/notices/search", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query, fields: ["publication-number", "notice-title", "buyer-name", "publication-date"], limit: Math.min(100, max * 4), page: 1 }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`ted ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const body = (await res.json()) as { notices?: { "publication-number": string; "notice-title"?: Multi; "buyer-name"?: Multi; "publication-date"?: string; links?: { html?: Record<string, string> } }[] };
      const lang = LANG3[country.toUpperCase()] ?? "eng";
      const out = new Map<string, Place>();
      for (const n of body.notices ?? []) {
        const name = pick(n["buyer-name"], lang);
        if (!name || out.has(name.toLowerCase())) continue;
        const full = pick(n["notice-title"], lang);
        // English titles read "<Country> – <CPV label> – <title as written>"
        const title = full.split(" – ").slice(-1)[0] || full;
        const url = n.links?.html?.[lang.slice(0, 3).toUpperCase()] ?? n.links?.html?.ENG ?? `https://ted.europa.eu/en/notice/-/detail/${n["publication-number"]}`;
        out.set(name.toLowerCase(), { name, source: "tender", sourceUrl: url, signal: { kind: "tender", title: title.slice(0, 160), date: n["publication-date"]?.slice(0, 10), url } });
        if (out.size >= max) break;
      }
      return [...out.values()];
    },
  };
}
