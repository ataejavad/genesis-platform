import type { ExchangeQuestion } from "@/db/schema";

/*
 * Two-door chat rules (Javad 2026-12-25): the chat asks the questions of the topic it hears, one at a time with ready
 * answers, so the search is precise without a form. Works without AI (real people's text never goes to a free model);
 * the questions themselves are data rows (exchange_areas), so a new area or audience needs no code.
 */

export type Door = "need" | "offer";
export type AreaRow = { slug: string; name: Record<string, string>; keywords: string[]; questions: ExchangeQuestion[]; open: boolean; sort: number };

/** at most this many questions per post: enough for a precise search, short enough to finish */
export const MAX_QUESTIONS = 4;

const norm = (s: string) => ` ${s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** The area whose words appear most in the text; "other" (or the last area) when none fits. */
export function detectArea(text: string, areas: AreaRow[]): string {
  const t = norm(text);
  let best: { slug: string; hits: number } | null = null;
  for (const a of areas.filter((x) => x.open)) {
    // a keyword matches as a whole word or as the start of one ("componenti" for "component")
    const hits = a.keywords.filter((k) => k && t.includes(` ${norm(k).trim()}`)).length;
    if (hits && (!best || hits > best.hits)) best = { slug: a.slug, hits };
  }
  return best?.slug ?? areas.find((a) => a.slug === "other")?.slug ?? areas[areas.length - 1]?.slug ?? "other";
}

export const pickLang = (m: Record<string, string> | undefined, lang: string) => (m ? (m[lang] ?? m.en ?? Object.values(m)[0] ?? "") : "");
export const pickChips = (m: Record<string, string[]> | undefined, lang: string) => (m ? (m[lang] ?? m.en ?? []) : []);

/** The questions of this area for this door, in order, capped. */
export function questionsFor(area: AreaRow | undefined, door: Door) {
  return (area?.questions ?? []).filter((q) => q.door === door || q.door === "both").slice(0, MAX_QUESTIONS);
}

/** The next unanswered question (a skipped one counts as answered with ""), or null when the card is ready. */
export function nextQuestion(area: AreaRow | undefined, door: Door, answers: Record<string, string>) {
  const list = questionsFor(area, door);
  const i = list.findIndex((q) => !(q.key in answers));
  return i < 0 ? null : { q: list[i], index: i, total: list.length };
}

/** First sentence of the text, short enough for a card title ("5.000 boxes" stays whole). */
export function titleOf(text: string) {
  const first = text.split(/[.!?؟](?=\s|$)|\n/)[0].trim();
  return (first.length > 80 ? `${first.slice(0, 77).trimEnd()}…` : first) || text.slice(0, 80);
}

/** Only answers to questions of this area and door, trimmed; skipped ones dropped. */
export function cleanAnswers(area: AreaRow | undefined, door: Door, answers: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const q of questionsFor(area, door)) {
    const v = answers[q.key];
    if (typeof v === "string" && v.trim()) out[q.key] = v.trim().slice(0, 300);
  }
  return out;
}

/* ───────────── Matching a need with an offer (inside the platform) ───────────── */

const STOP = new Set(["the", "and", "for", "with", "our", "you", "your", "need", "have", "want", "looking", "per", "che", "una", "con", "der", "die", "und", "für", "mit", "wir", "ein", "eine", "برای", "که", "این", "یک", "را", "می‌خواهیم", "داریم"]);

export const words = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOP.has(w)));

/** Fit 0-100 between a need and an offer, and the reasons shown to both sides. */
export function fitOf(need: { area: string; text: string; title: string; country?: string | null; details: Record<string, string> }, offer: { area: string; text: string; title: string; country?: string | null; details: Record<string, string> }) {
  const a = words(`${need.title} ${need.text} ${Object.values(need.details).join(" ")}`);
  const b = words(`${offer.title} ${offer.text} ${Object.values(offer.details).join(" ")}`);
  const shared = [...a].filter((w) => b.has(w));
  const sameArea = need.area === offer.area && need.area !== "other";
  let fit = Math.min(60, shared.length * 15) + (sameArea ? 30 : 0);
  if (need.country && offer.country && need.country === offer.country) fit += 10;
  fit = Math.min(100, fit);
  return { fit, shared: shared.slice(0, 5), sameArea, sameCountry: Boolean(need.country && need.country === offer.country) };
}

/** below this a match is not proposed (two shared words, or the same area and one word) */
export const MIN_FIT = 45;

/* ───────────── Context from the company's Persona ───────────── */

/** What the Persona already knows, by question source ("country", "industry", "offers", "customers"). */
export type Profile = { values: Partial<Record<NonNullable<ExchangeQuestion["from"]>, string>>; line: string[] };

/** Fills the questions the Persona already answers (unless the company answered them itself); returns the keys filled. */
export function applyProfile(area: AreaRow | undefined, door: Door, answers: Record<string, string>, profile?: Profile | null) {
  const out = { ...answers };
  const filled: string[] = [];
  if (!profile) return { answers: out, filled };
  for (const q of questionsFor(area, door)) {
    const v = q.from ? profile.values[q.from] : undefined;
    if (v && !(q.key in out)) {
      out[q.key] = v;
      filled.push(q.key);
    }
  }
  return { answers: out, filled };
}

/* ───────────── The dashboard chat picks this skill from the conversation ───────────── */

const OFFER_ASK = [
  /\b(find|get|want|need|looking for) (me |us )?(new )?(buyers|customers|clients)\b|\b(we|i) (sell|offer|produce|make|supply|have spare|have free)\b|sell (our|my)\b/,
  /\b(trovare|cerco|cerchiamo) (nuovi )?(clienti|acquirenti|compratori)\b|\b(vendiamo|offriamo|produciamo|forniamo)\b|vendere (i nostri|il nostro|la nostra)\b/,
  /\b(neue )?(kunden|käufer|abnehmer) (finden|gewinnen|suchen)\b|\bwir (verkaufen|bieten|produzieren|liefern|haben freie)\b/,
  /(خریدار|مشتری)[‌ ]?(تازه|جدید)?.{0,20}(پیدا|بگرد|می‌خواهم|میخوام|لازم)|می[‌ ]?فروشیم|عرضه می[‌ ]?کنیم|تولید می[‌ ]?کنیم|ظرفیت خالی داریم|برای فروش دار(م|یم)/,
];

/** "We sell X" / "find me buyers" in the dashboard chat opens the two-door card on the offer side. */
export const wantsOfferDoor = (text: string) => OFFER_ASK.some((re) => re.test(text.toLowerCase()));
