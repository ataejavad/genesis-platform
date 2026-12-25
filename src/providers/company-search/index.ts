import type { Env } from "../registry";
import { chosen } from "../registry";
import { llm, llmEnabled } from "../llm";
import { aiWebSearch } from "./ai-web";
import { apifyMaps } from "./apify";
import { apifyWeb } from "./apify-web";
import { tedTenders } from "./ted";

/*
 * Company finder source, provider-agnostic. COMPANY_SEARCH_PROVIDER = apify | import (auto: apify with its key).
 * "import" means no search: a list is imported (npm run agents:outbound -- --import file.json).
 *
 * Buyer sources (Javad 2026-12-25: "why only Google Maps?"): the buyer finder asks several sources at once, each behind
 * this same interface: the map, web search results, public tenders (buyers that already bought something similar
 * with public money) and an AI web search. COMPANY_SEARCH_SOURCES picks them (comma list; default: every one that can
 * run with the keys that are set). A new source = one adapter file here + one entry in the registry.
 */
export type Place = {
  name: string;
  category?: string;
  city?: string;
  region?: string;
  website?: string;
  phone?: string;
  email?: string;
  rating?: number;
  reviews?: number;
  mapsUrl?: string;
  closed?: boolean;
  /** which source found it (set by the buyer finder from the adapter when missing) */
  source?: SourceId;
  /** web result: the page we found and its snippet; AI search: why it named the company */
  sourceUrl?: string;
  note?: string;
  /** a buying signal with its date and where to check it (public tender) */
  signal?: { kind: "tender"; title: string; date?: string; url?: string };
};

export type SourceId = "maps" | "web" | "tender" | "ai";

export type CompanySearch = {
  provider: string;
  /** what kind of source it is (shown next to every reason) */
  source?: SourceId;
  /** how many of a run's searches this source takes (default all); the paid or slower ones take fewer */
  queries?: number;
  /** what one result costs us, for the cost per customer */
  eurPerResult: number;
  search: (q: { term: string; region: string; country: string; max: number }) => Promise<Place[]>;
};

export function companySearchFromEnv(env: Env = process.env, fetchImpl: typeof fetch = fetch): CompanySearch | null {
  return chosen("company_search", env) === "apify" && env.APIFY_TOKEN ? apifyMaps(env.APIFY_TOKEN, fetchImpl) : null;
}

export const BUYER_SOURCES: SourceId[] = ["maps", "web", "tender", "ai"];

/** Every buyer source that can run now, in the order of COMPANY_SEARCH_SOURCES (default all that can run). */
export function companySearchesFromEnv(env: Env = process.env, fetchImpl: typeof fetch = fetch): CompanySearch[] {
  const wanted = (env.COMPANY_SEARCH_SOURCES?.split(",").map((s) => s.trim()).filter(Boolean) ?? BUYER_SOURCES) as SourceId[];
  const out: CompanySearch[] = [];
  for (const s of wanted) {
    if (s === "maps") {
      const m = companySearchFromEnv(env, fetchImpl);
      if (m) out.push({ ...m, source: "maps" });
    } else if (s === "web" && env.APIFY_TOKEN) out.push(apifyWeb(env.APIFY_TOKEN, fetchImpl));
    else if (s === "tender") out.push(tedTenders(fetchImpl));
    else if (s === "ai" && llmEnabled({ webSearch: true }, env)) out.push(aiWebSearch((req) => llm(env).complete(req)));
  }
  return out;
}

/** Which sources would run, for the cockpit (no calls). */
export function buyerSourcesStatus(env: Env = process.env) {
  const on = new Set(companySearchesFromEnv(env).map((s) => s.source));
  const wanted = new Set(env.COMPANY_SEARCH_SOURCES?.split(",").map((s) => s.trim()) ?? BUYER_SOURCES);
  const need: Record<SourceId, string> = { maps: "APIFY_TOKEN", web: "APIFY_TOKEN", tender: "nothing (free, EU countries)", ai: "an AI model with web search (Gemini or Claude)" };
  return BUYER_SOURCES.map((s) => ({ source: s, on: on.has(s), wanted: wanted.has(s), needs: need[s] }));
}

/** Directory, social and marketplace sites are not buyers themselves. */
export const NOT_A_COMPANY_SITE = /(^|\.)(linkedin|facebook|instagram|youtube|twitter|x|tiktok|wikipedia|paginegialle|paginebianche|europages|kompass|yelp|tripadvisor|amazon|ebay|alibaba|gelbeseiten|dasoertliche|wlw|indeed|glassdoor|infobel|cylex|prontopro|houzz|reddit|medium|google|bing|yahoo|trustpilot|misterimprese|registroimprese|ufficiocamerale|reportaziende|northdata|firmenwissen|companyhouse)\./i;
