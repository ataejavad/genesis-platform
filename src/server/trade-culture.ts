import type { HubDoc } from "./hubs";
import type { TradeDoc, TradePack } from "./trades";

/*
 * Culture check (Javad 2026-12-27): every industry page must read like it was written inside that trade, in that
 * country, in that language: the trade's own words, its form of address, no translated or generic marketing phrases,
 * and pictures that are licensed and show this trade in this country. Runs on every version (trades.ts) and on every
 * trade pack before it goes to approval. An error keeps the version "coming"; a warning is shown to the approver.
 */

export type CultureIssue = { level: "error" | "warn"; lang?: string; where: string; why: string };

// Generic phrases that make a page read as translated marketing in any trade (language rules, not trade rules).
const GENERIC: Record<string, string[]> = {
  en: ["innovative solutions", "cutting-edge", "state-of-the-art", "seamless", "leverage", "synergy", "game-changer", "unlock the power", "revolutionize", "best-in-class", "one-stop shop"],
  it: ["soluzioni innovative", "all'avanguardia", "sinergia", "a 360 gradi", "eccellenza", "rivoluzionare", "leader di settore", "a tutto tondo"],
  de: ["innovative lösungen", "ganzheitlich", "synergie", "revolutionieren", "state of the art", "best in class", "rundum-sorglos"],
  fa: ["راهکارهای نوآورانه", "انقلابی", "هم‌افزایی"],
};

// how many of the trade's required words a page must use at least, before it reads as generic
export const MIN_TRADE_WORDS = 3;

const walk = (v: unknown, out: string[] = []): string[] => {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => walk(x, out));
  else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => !["slug", "industry", "scene", "kind", "lang", "ref", "art", "src", "sourceUrl", "url", "key", "state", "time"].includes(k) && walk(x, out));
  return out;
};
const norm = (s: string) => s.toLocaleLowerCase().replace(/[’`]/g, "'");

/**
 * The ways a glossary word can appear on the page. Research often writes one entry as "tempered glass / toughened
 * glass" or "insulating glass unit (IGU)": the page uses one of those, never the whole entry, so each counts.
 */
export function termVariants(term: string): string[] {
  const out = new Set<string>();
  for (const part of term.split(/\s+\/\s+|;\s*/)) {
    const p = part.trim();
    if (!p) continue;
    out.add(norm(p));
    const bare = p.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
    if (bare) out.add(norm(bare));
    for (const m of p.matchAll(/\(([^)]+)\)/g)) if (m[1].trim().length >= 2) out.add(norm(m[1].trim()));
  }
  return [...out].filter((x) => x.length >= 2);
}
const uses = (text: string, term: string) => termVariants(term).some((v) => text.includes(v));

/** The words a visitor reads on one version: trade pack + the country research in the same language. */
export function pageText(pack: TradeDoc, doc: HubDoc | null) {
  const { voice: _v, ...country } = doc ?? ({} as Partial<HubDoc>);
  return norm(walk(pack).concat(walk(country)).join(" \n "));
}

/** One version (trade pack in a language × the country's research and culture profile). */
export function cultureCheck(pack: TradeDoc, doc: HubDoc | null, country: string): CultureIssue[] {
  const l = pack.lang;
  const out: CultureIssue[] = [];
  if (!doc) return [{ level: "error", lang: l, where: "research", why: `no approved research for ${country} in this language` }];
  const v = doc.voice;
  if (!v) return [{ level: "error", lang: l, where: "culture profile", why: `no culture and language profile for ${country} yet: research it first` }];
  const text = pageText(pack, doc);
  const terms = v.glossary.filter((g) => g.term[l]);
  if (terms.length < MIN_TRADE_WORDS) out.push({ level: "error", lang: l, where: "glossary", why: `the profile has only ${terms.length} trade words in this language (needs ${MIN_TRADE_WORDS})` });
  const required = terms.filter((g) => g.required);
  const found = required.filter((g) => uses(text, g.term[l]));
  if (required.length && found.length < Math.min(MIN_TRADE_WORDS, required.length)) {
    out.push({ level: "error", lang: l, where: "words", why: `reads generic: uses ${found.length} of the trade's ${required.length} key words (${required.map((g) => g.term[l]).join(", ")})` });
  } else {
    for (const g of required.filter((x) => !found.includes(x))) out.push({ level: "warn", lang: l, where: "words", why: `trade word not used: "${g.term[l]}"` });
  }
  for (const w of [...(v.avoid[l] ?? []), ...(GENERIC[l] ?? [])]) if (text.includes(norm(w))) out.push({ level: "error", lang: l, where: "words", why: `"${w}" reads translated or generic in this trade` });
  for (const m of pack.media) {
    if (m.countries.length && !m.countries.includes(country)) out.push({ level: "error", lang: l, where: `picture ${m.src}`, why: `shows ${m.countries.join("/")}, not ${country}` });
  }
  for (const m of doc.media ?? []) {
    if (!m.licence || !m.sourceUrl || !m.credit) out.push({ level: "error", lang: l, where: `picture ${m.src}`, why: "needs a licence for commercial use, a credit and a source address" });
  }
  if (!v.reviewed[l]) out.push({ level: "warn", lang: l, where: "trade reader", why: "nobody from the trade has read this language yet: search engines wait for it" });
  return out;
}

/** Checks on a pack by itself, before it goes to approval: untranslated texts, generic phrases, pictures. */
export function packIssues(p: TradePack): CultureIssue[] {
  const out: CultureIssue[] = [];
  const texts: { en: string; [k: string]: string }[] = [];
  const collect = (v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v) && typeof (v as { en?: unknown }).en === "string" && Object.values(v).every((x) => typeof x === "string")) texts.push(v as { en: string });
    else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => k !== "slug" && collect(x));
  };
  collect(p);
  const langs = [...new Set(texts.flatMap((t) => Object.keys(t)))];
  for (const l of langs.filter((x) => x !== "en")) {
    // a long text identical to English was never translated (short ones can be names or codes)
    const same = texts.filter((t) => t[l] && t.en.length > 24 && t[l] === t.en);
    if (same.length > 3) out.push({ level: "error", lang: l, where: "texts", why: `${same.length} texts are the English ones copied: translate them in the trade's words` });
    else for (const t of same) out.push({ level: "warn", lang: l, where: "texts", why: `same as English: "${t.en.slice(0, 50)}…"` });
  }
  for (const l of langs) {
    const all = norm(texts.map((t) => t[l] ?? "").join(" \n "));
    for (const w of GENERIC[l] ?? []) if (all.includes(norm(w))) out.push({ level: "error", lang: l, where: "words", why: `"${w}" reads translated or generic` });
  }
  const hours = p.day.moments.map((m) => m.time);
  if ([...hours].sort().join() !== hours.join()) out.push({ level: "error", where: "day", why: "moments of the day must be in time order" });
  if (p.example && p.example.day.length !== p.day.moments.length) out.push({ level: "error", where: "example", why: "the example business needs one line per moment of the day" });
  if (!p.slug.en) out.push({ level: "error", where: "address", why: "the pack needs an English address word (x-default)" });
  return out;
}
