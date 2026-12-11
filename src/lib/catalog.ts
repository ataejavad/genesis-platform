import { pick, type L } from "@/mock/site";

/*
 * The industry catalogue as the site uses it (Javad 2026-12-11: industries are data, not code). Rows live in Postgres
 * (tables industries, industry_sites, taxonomy_nodes; src/server/catalog.ts loads them); this file only holds the shapes
 * and pure helpers, so server pages and client components share them. A new industry or country = rows in the cockpit.
 */

// Facts that differ by country (market numbers, pains, rules), shown as the preview until the research page is approved.
export type CountryFacts = {
  country: string;
  flag: string;
  overview: L;
  stats: { companies: number; employees: string; marketSize: string; aiAdoption: string };
  pains: L[];
  law: L;
  // Every block shows where it came from and when; facts go live only after 2 trusted sources agree.
  sources: { stats: string; law: string; updated: string; lawUpdated: string };
};

export type IndustryStatus = "idea" | "planned" | "live" | "paused";
export type SiteStatus = "planned" | "researching" | "review" | "live" | "paused";

/** One industry (a group of NACE classes) with its countries. `live` = shown in menus and lists. */
export type Industry = {
  slug: string;
  icon: string;
  /** NACE codes as shown to readers, e.g. "F43.21 / F43.22" */
  nace: string;
  naceCodes: string[];
  apqc: string[];
  status: IndustryStatus;
  live: boolean;
  name: L;
  /** words that tell the chat a visitor is in this trade (one pattern for all languages) */
  keywords: string;
  countries: CountryFacts[];
};

/** Explore: the NACE tree (section › class); classes covered by an industry link to it, the rest can be requested. */
export type Sector = { code: string; name: L; subs: { nace: string; name: L; industry?: string }[] };

export type Catalog = { industries: Industry[]; sectors: Sector[] };

export const EMPTY_CATALOG: Catalog = { industries: [], sectors: [] };

/** Flag emoji from a two-letter country code. */
export const flagOf = (cc: string) => cc.toUpperCase().replace(/[A-Z]/g, (ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65));

export const liveOf = (c: Catalog) => c.industries.filter((i) => i.live);

// Rows tagged with one industry in one country (news, tenders, directory, posts) use this key, e.g. "glass-de".
export const hubKey = (industry: string, country: string) => `${industry}-${country.toLowerCase()}`;

// Country of an industry: the asked one if the industry covers it, else the first one.
export function factsFor(industry: Industry, country?: string | null): CountryFacts {
  return industry.countries.find((c) => c.country === country?.toUpperCase()) ?? industry.countries[0];
}

export function industryOfKey(c: Catalog, key: string) {
  const [slug, cc] = key.split("-");
  const industry = c.industries.find((i) => i.slug === slug);
  return industry && industry.countries.length ? { industry, facts: factsFor(industry, cc) } : null;
}

/** Industry the visitor's words point to, among the given ones. */
export function detectIndustry(text: string, among: Pick<Industry, "slug" | "keywords">[]) {
  return among.find((i) => {
    if (!i.keywords) return false;
    try {
      return new RegExp(i.keywords, "i").test(text);
    } catch {
      return false;
    }
  })?.slug;
}

export const industryName = (i: Pick<Industry, "name">, locale: string) => pick(i.name, locale);

/** "F43.21" → "43.21" (taxonomy codes have no section letter). */
export const naceKey = (code: string) => code.replace(/^[A-Z]/, "");
