import type { Env } from "../registry";
import { chosen } from "../registry";
import { tedNotices } from "./ted";

/*
 * Public tenders shown as real demand in the marketplace (Javad 2026-12-25: never an empty or invented market).
 * TENDERS_PROVIDER = ted | none (auto: ted, free, no key, reuse allowed). A national portal (ANAC, service.bund.de …)
 * is one more adapter file here + a registry option.
 */

export type TenderNotice = {
  /** notice number at the source */
  ref: string;
  title: string;
  buyer: string;
  /** two-letter country of the buyer */
  country: string;
  url: string;
  publishedAt: Date | null;
  deadline: Date | null;
};

export type TenderSource = {
  provider: string;
  /** notices with any of these words, buyers in this country, published after `since` (newest first) */
  search: (q: { words: string[]; country: string; since: Date; max: number }) => Promise<TenderNotice[]>;
};

export function noTenders(): TenderSource {
  return { provider: "none", search: async () => [] };
}

export function mockTenders(items: TenderNotice[] = []): TenderSource {
  return {
    provider: "mock",
    search: async ({ words, country, since, max }) =>
      items.filter((t) => t.country === country && (!t.publishedAt || t.publishedAt >= since) && words.some((w) => t.title.toLowerCase().includes(w.toLowerCase()))).slice(0, max),
  };
}

export function tendersFromEnv(env: Env = process.env, fetchImpl: typeof fetch = fetch): TenderSource {
  return chosen("tenders", env) === "ted" ? tedNotices(fetchImpl) : noTenders();
}
