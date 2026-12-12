// Dedicated solution requests (Javad 2026-12-12, thread "Add dedicated custom solution entry"): a company describes a
// problem we do not list. We are an integrator, not a software house, so every request passes the same fit filter
// before a person spends time on it. Pure: no model, no database (shared by the server, the cockpit and the tests).
// The verdict is a suggestion for the person who answers; nothing is declined automatically.

/** Lead hook of these requests (Cockpit › Leads, notify skips the newsletter opt-in for it). */
export const CUSTOM_HOOK = "custom";

/** The three end values we sell (value frame, Javad 2026-12-12). */
export const OUTCOMES = ["revenue", "profit", "independence"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** EU size classes (doc 13 taxonomy); our customers are 10–249 people, the rest is a case for a person. */
export const SIZES = ["1-9", "10-49", "50-249", "250+"] as const;
export type Size = (typeof SIZES)[number];

export const TIMINGS = ["now", "quarter", "exploring"] as const;
export type Timing = (typeof TIMINGS)[number];

export type Flag = "physical" | "sensitive" | "build" | "small" | "large" | "new_industry" | "vague";
export type Verdict = "fit" | "review" | "outside";

/** Work done by hands on site: we deliver online through partners (principle 16), so it is outside our scope. */
const PHYSICAL = /\b(install(?:ation|ing)?\s+(?:the\s+)?(?:panels?|boiler|windows?|roof)|construction work|cleaning|transport of goods|deliver(?:y|ing) goods|repair(?:ing)? (?:the )?(?:machine|car|roof)|ristruttur|pulizi|trasporto merci|riparazion|montaggio|bauarbeiten|reinigung|warentransport|reparatur)|تعمیر|نظافت|حمل بار|ساخت و ساز|نصب پنل/i;

/** Data we do not touch in the first phase without a closer look (principle 28). */
const SENSITIVE = /\b(patient|medical record|health data|biometric|criminal record|minors?|cartella clinica|dati sanitari|pazient|biometric|gesundheitsdaten|patientendaten|biometrisch)|پرونده پزشکی|بیمار|بیومتریک|سوابق کیفری/i;

/** "Build us a new app or platform": we integrate what exists; a build is checked against buy-and-connect first. */
const BUILD = /\b(build|develop|program|code)\s+(?:us\s+|me\s+)?(?:a|an|our|my)?\s*(?:new\s+)?(?:app|software|platform|marketplace|website from scratch)|\b(sviluppare|programmare|creare)\s+(?:un[' ]?|una\s+)?(?:app|software|piattaforma)|\b(entwickeln|programmieren)\b.*\b(app|software|plattform)|ساخت (?:اپلیکیشن|نرم‌افزار|پلتفرم)|برنامه‌نویسی/i;

export type FitInput = { problem: string; size: Size; industryKnown: boolean };

/** Flags and a suggested verdict: "outside" only for on-site manual work, "review" for anything unusual, else "fit". */
export function fitCheck(x: FitInput): { verdict: Verdict; flags: Flag[] } {
  const flags: Flag[] = [];
  const p = x.problem;
  if (PHYSICAL.test(p)) flags.push("physical");
  if (SENSITIVE.test(p)) flags.push("sensitive");
  if (BUILD.test(p)) flags.push("build");
  if (x.size === "1-9") flags.push("small");
  if (x.size === "250+") flags.push("large");
  if (!x.industryKnown) flags.push("new_industry");
  if (p.replace(/\s+/g, " ").trim().length < 40) flags.push("vague");
  const verdict: Verdict = flags.includes("physical") ? "outside" : flags.length ? "review" : "fit";
  return { verdict, flags };
}

/** Requests with the same area, outcome and trade are one pattern: three of them = a catalogue candidate. */
export const PRODUCTIZE_AT = 3;
export const patternOf = (area: string, outcome: Outcome, industry: string) => `${area}:${outcome}:${industry}`;

/** What each flag means, for the cockpit (English, Javad's choice). */
export const FLAG_HELP: Record<Flag, string> = {
  physical: "on-site manual work: outside our scope (we deliver online through partners)",
  sensitive: "health, biometric or other special data: check before accepting (GDPR art. 9)",
  build: "asks for new software: first check if an existing product + integration does it",
  small: "1–9 people: below our target size; the fee must still pay for the work",
  large: "250+ people: above our target size; procurement and security reviews take longer",
  new_industry: "trade not yet a live hub: a market signal (add the row if it repeats)",
  vague: "very short description: ask one question before pricing",
};
