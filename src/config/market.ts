/*
 * Marketplace (Javad 2026-12-25): one market with four lists (Demand, Supply, Companies, Agents), an agent each company
 * sets up, and entry for outside agents with the company's own key. Numbers in one place.
 */
export const MARKET = {
  /** tenders: how far back a sync looks, how many per area × country, when a notice without a deadline leaves */
  tenderLookbackDays: 21,
  tendersPerQuery: 15,
  tenderTtlDays: 60,
  /** keywords of an area sent to the tender search (longest first; short words find noise) */
  tenderWords: 6,
  /** agents: how many per company, how far back a new agent looks, results per run, "interested" said by itself per day */
  agentsPerCompany: 5,
  agentLookbackDays: 30,
  hitsPerRun: 10,
  autoInterestPerDay: 5,
  /** one company (person, its agent or its key) says "interested" at most this often per day */
  interestPerDay: 20,
  /** an outside agent's key: writes per day (interest + posts) */
  keyWritesPerDay: 20,
  /** a company's outside agent keys */
  keysPerCompany: 3,
  /** a tender fits an agent from this score (same scale as matches: 0-100) */
  minTenderFit: 30,
} as const;
