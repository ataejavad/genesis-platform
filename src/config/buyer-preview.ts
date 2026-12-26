import type { SourceId } from "@/providers/company-search";

/*
 * Free buyer preview in the home page hero (Javad 2026-12-26). Caps keep the free tiers alive (free-first): a map
 * result costs about €0.004, so one preview (2 words × 8 results) is about €0.06 and the default day cap about €1.
 * Change a number here (or its env variable) and nothing else.
 */
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export const BUYER_PREVIEW = {
  /** companies shown in the hero */
  show: 5,
  /** results asked from each source per search word */
  perSearch: 8,
  /** search words taken from "who buys from you" */
  maxTerms: 2,
  /** free previews per visitor per 24 h */
  perVisitorDay: num(process.env.BUYER_PREVIEW_PER_VISITOR_DAY, 2),
  /** free previews for the whole site per 24 h */
  perDay: num(process.env.BUYER_PREVIEW_PER_DAY, 15),
  /** how long one source may take before we show what we have */
  budgetMs: num(process.env.BUYER_PREVIEW_BUDGET_MS, 40_000),
  /** cheap sources only; the AI web search stays with the paid buyer finder */
  sources: ["maps", "tender"] as SourceId[],
  /** lead and CRM labels */
  hook: "buyer-preview",
  leadIndustry: "customer-finding",
  /** a list we promised by hand (no source could run) is sent within this many hours (ops-watch) */
  handHours: 24,
} as const;
