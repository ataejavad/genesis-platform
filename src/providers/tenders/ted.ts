import type { TenderNotice, TenderSource } from ".";

/**
 * Tender notices on TED (Tenders Electronic Daily, the EU's official journal of public procurement). Free, no key,
 * reuse allowed (Commission Decision 2011/833/EU). Same search API as the buyer finder's tender source, but here every
 * notice is kept as an open demand with its deadline and its official page.
 */
const ISO3: Record<string, string> = { AT: "AUT", BE: "BEL", BG: "BGR", HR: "HRV", CY: "CYP", CZ: "CZE", DK: "DNK", EE: "EST", FI: "FIN", FR: "FRA", DE: "DEU", GR: "GRC", HU: "HUN", IE: "IRL", IT: "ITA", LV: "LVA", LT: "LTU", LU: "LUX", MT: "MLT", NL: "NLD", PL: "POL", PT: "PRT", RO: "ROU", SK: "SVK", SI: "SVN", ES: "ESP", SE: "SWE", NO: "NOR", IS: "ISL", LI: "LIE", CH: "CHE" };
const LANG3: Record<string, string> = { IT: "ita", DE: "deu", AT: "deu", FR: "fra", ES: "spa", NL: "nld", PL: "pol", PT: "por" };

type Multi = Record<string, string | string[]> | undefined;
const pick = (v: Multi, lang: string) => {
  if (!v) return "";
  const x = v[lang] ?? v.eng ?? Object.values(v)[0];
  return (Array.isArray(x) ? x[0] : x)?.toString().replace(/\s+/g, " ").trim() ?? "";
};
const day = (s: string | string[] | undefined) => {
  const v = Array.isArray(s) ? s[0] : s;
  const d = v ? new Date(v.slice(0, 10)) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

export function tedNotices(fetchImpl: typeof fetch = fetch): TenderSource {
  return {
    provider: "ted",
    async search({ words, country, since, max }) {
      const iso3 = ISO3[country.toUpperCase()];
      const terms = words.map((w) => w.replace(/["\\]/g, "").trim()).filter((w) => w.length >= 3).slice(0, 8);
      if (!iso3 || !terms.length) return [];
      const from = since.toISOString().slice(0, 10).replace(/-/g, "");
      const query = `(${terms.map((t) => `FT~"${t}"`).join(" OR ")}) AND buyer-country=${iso3} AND publication-date>=${from} SORT BY publication-date DESC`;
      const res = await fetchImpl("https://api.ted.europa.eu/v3/notices/search", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ query, fields: ["publication-number", "notice-title", "buyer-name", "publication-date", "deadline-receipt-tender-date-lot"], limit: Math.min(100, max), page: 1 }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`ted ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const body = (await res.json()) as { notices?: { "publication-number": string; "notice-title"?: Multi; "buyer-name"?: Multi; "publication-date"?: string; "deadline-receipt-tender-date-lot"?: string | string[]; links?: { html?: Record<string, string> } }[] };
      const lang = LANG3[country.toUpperCase()] ?? "eng";
      const out: TenderNotice[] = [];
      for (const n of body.notices ?? []) {
        const full = pick(n["notice-title"], lang);
        const buyer = pick(n["buyer-name"], lang);
        if (!full || !n["publication-number"]) continue;
        // English titles read "<Country> – <CPV label> – <title as written>"
        const title = (full.split(" – ").slice(-1)[0] || full).slice(0, 200);
        const url = n.links?.html?.[lang.slice(0, 3).toUpperCase()] ?? n.links?.html?.ENG ?? `https://ted.europa.eu/en/notice/-/detail/${n["publication-number"]}`;
        out.push({ ref: n["publication-number"], title, buyer: buyer || "—", country: country.toUpperCase(), url, publishedAt: day(n["publication-date"]), deadline: day(n["deadline-receipt-tender-date-lot"]) });
        if (out.length >= max) break;
      }
      return out;
    },
  };
}
