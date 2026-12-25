/*
 * Buyer finder settings (Javad 2026-12-25: "find buyers outside the platform for a company on it"). Limits keep the
 * free tiers alive (Apify ~€0.004 a map result, free AI quota); the sales-service market and prices are still open, so
 * they live here as settings, not in code paths. Change a number here (or its env variable) and nothing else.
 */

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export const BUYER = {
  /** likely buyers kept from one run (twice as many are looked at) */
  maxPerRun: num(process.env.BUYER_MAX_PER_RUN, 15),
  /** runs per company per calendar month (each run spends map results) */
  runsPerMonth: num(process.env.BUYER_RUNS_PER_MONTH, 4),
  /** map searches per run (buyer type × words × region), so one run stays inside one request and the free credit */
  maxQueries: 6,
  /** websites read by the AI model per run, best first (only when the buyer-finder agent is on and under budget) */
  aiReadTop: num(process.env.BUYER_AI_READ_TOP, 5),
  /** a buyer kept by the company waits at most this long for our approval of the first contact (promise) */
  approvalHours: 24,
  /** an approved first contact the company has not sent after this many days is flagged (we nudge them) */
  sendDays: 5,
  /** a company that never looked at its new suggestions after this many days is flagged */
  reviewDays: 7,
} as const;

/**
 * Price hypothesis for the customer-finding service (2026-12-24 proposal, NOT confirmed by Javad). Shown in the cockpit
 * only; nothing is billed from these numbers until Javad confirms them and a catalogue product exists.
 */
export const BUYER_PRICE = {
  confirmed: false,
  setupEur: num(process.env.BUYER_PRICE_SETUP_EUR, 490),
  monthlyEur: num(process.env.BUYER_PRICE_MONTHLY_EUR, 390),
  perHeldMeetingEur: num(process.env.BUYER_PRICE_PER_MEETING_EUR, 200),
} as const;

/** Why a company says a suggestion is not a buyer; "wrong_type" teaches the finder to skip that business category. */
export const DROP_REASONS = ["wrong_type", "too_small", "too_far", "already_customer", "competitor", "other"] as const;
export type DropReason = (typeof DROP_REASONS)[number];

export const BUYER_STATUSES = ["suggested", "kept", "dropped", "approved", "contacted", "replied", "meeting", "won", "lost"] as const;
export type BuyerStatus = (typeof BUYER_STATUSES)[number];
/** what the company may record after it sent the first contact */
export const OUTCOMES = ["contacted", "replied", "meeting", "won", "lost"] as const;
