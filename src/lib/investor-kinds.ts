/** The four ways to work with us on the investors page (phase A); shared by the page, the API and the cockpit. */
export const INVESTOR_KINDS = ["strategic", "angel", "fund", "crowd"] as const;
export type InvestorKind = (typeof INVESTOR_KINDS)[number];
