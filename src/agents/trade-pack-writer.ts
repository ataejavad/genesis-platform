import { extractJson, llm, llmEnabled } from "@/providers/llm";
import { SCENE_PROPS } from "@/config/scene-props";
import type { HubDoc, HubResearch } from "@/server/hubs";
import { cultureCheck, type CultureIssue, packIssues } from "@/server/trade-culture";
import { buildTradeDoc, tradePackSchema, type TradePack, textsOf } from "@/server/trades";

/*
 * Trade-pack writer (2026-12-27, Javad: the engine itself writes each industry page in that trade's words and
 * culture). Input = the industry row, its researched countries with their culture and language profile, and one
 * approved pack as a format reference only. Output = a trade pack written natively in every language the industry's
 * sites need (never translated from English), checked by packIssues; a failed check gets one repair round.
 * No web search: everything it may state comes from the research. It never adds pictures (they need a licence and a
 * source) or an example business, and always uses the general opening scene until a trade scene is drawn.
 */

export const packWriterEnabled = () => llmEnabled();

export type PackWriterInput = {
  industry: { slug: string; name: Record<string, string>; nace: string[] };
  /** latest research per country of the industry, each with its culture profile (voice) */
  research: HubResearch[];
  /** languages the industry's sites are published in; English is always written (x-default) */
  langs: string[];
  /** an approved pack, shown only for its structure */
  reference: TradePack;
  /** the general services a day moment may point at (service.ref), from the approved packs */
  services: string[];
  /** template phrases every approved pack shares (news follow line …): reusing them is not copying */
  shared?: string[];
  lessons?: string[];
};

export type PackWriterResult = { pack: TradePack; issues: CultureIssue[]; rounds: number; usage: { input: number; output: number } };

/**
 * The reference pack as a shape only: every text becomes a placeholder with its length, so the writer sees which
 * fields exist and how long each text is, but has no other trade's sentences to copy (glass pack 2026-12-31 kept
 * copying 9-19 texts of the reference). Keys, times, service ids and pictogram names stay as they are.
 */
function shapeOnly(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shapeOnly);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.en === "string" && Object.values(o).every((x) => typeof x === "string")) return { en: `<${o.en.split(/\s+/).filter(Boolean).length} words>` };
    return Object.fromEntries(Object.entries(o).filter(([k]) => k !== "example" && k !== "media").map(([k, x]) => [k, k === "buyers" || k === "suppliers" ? [] : shapeOnly(x)]));
  }
  return v;
}

const countryBrief = (r: HubResearch) => ({
  country: r.country,
  voice: r.voice ?? null,
  pains: r.pains.map((p) => ({ text: p.text, sources: p.sources.map((s) => s.url) })),
  deadlines: r.deadlines.map((d) => ({ id: d.id, date: d.date, title: d.title, what: d.what, offer: d.offer, sources: d.sources.map((s) => ({ name: s.name, url: s.url })) })),
  solutions: r.solutions.map((s) => ({ title: s.title, outcome: s.outcome })),
});

export function packPrompt(input: PackWriterInput, langs: string[], fix: CultureIssue[] = []) {
  const ref = JSON.stringify(shapeOnly(input.reference));
  return `You write the industry page of "${input.industry.name.en ?? input.industry.slug}" (industry id "${input.industry.slug}", NACE ${input.industry.nace.join(", ")}) for Legend Partner, a company that sets up AI and digital services for small firms.
Write it as one JSON "trade pack" in exactly these languages: ${langs.join(", ")}. Every text field is an object with one key per language.

Rules:
1. Write each language NATIVELY, as a person of this trade in that country talks: use the culture and language profile of each country below (form of address, tone, roles, documents, trust signals). Use the glossary words marked required in the language's texts; never use the words listed under "avoid". Do not translate from English: an Italian text must read as if written in Italian first.
2. Everything specific (laws, deadlines, incentives, numbers) must come from the research below. If a moment of the day exists only in one country's law, set "country" to that country code and put the research source URLs in "sources". Never invent figures, company names, customers or quotes.
3. The page shows how each service works INSIDE this trade, in its words: segments = 1-5 sub-trades with the job they really do; the day = 5-8 moments of a normal working day (times HH:MM in order) where one of these services helps: ${input.services.join(", ")} (service.ref must be one of them); each moment states where the money is, what they put in, the fee type (no amounts) and what they get back.
4. levels = 6 items (L0 to L5) of how far the business runs with our help; board columns = 4 stages of their own order flow, cards in the trade's words.
4b. Each segment gets "props": for each of its 4 stages, 1-3 objects the opening 3D scene draws for that stage, chosen from: ${SCENE_PROPS.join(", ")} (the work you would see at that step). "lanes.buyers" and "lanes.suppliers" stay empty lists: the page shows real marketplace listings there, never examples.
5. "slug" = the word people of the trade search for, per language, lowercase-hyphenated (no country). "industry" = "${input.industry.slug}". "scene" = "general". Leave out "media" and "example".
6. No hype ("cutting-edge", "innovative", "solutions for every need", "leader"): short, concrete, businesslike. The headline (hero.h1) names a moment or a pain of this trade's own work in its words (e.g. a bakery: "Night shifts in the workshop. Clear margins on every loaf."), never "digital services", "AI", "automation", "solutions" or "software": it must not still be true for another trade.
7. No made-up specifics: every price, amount of money and percentage must appear in the research; otherwise describe it in words ("a few cents a kilo", "a better margin"). Plain example data of the example shop (a quote number, a batch size) is fine. Never name a business, person or customer that is not in the research: use roles ("a trattoria nearby", "the bar on the corner"). Never promise a result ("zero missed orders", "guaranteed", "never again", "100%"): say what the service does.
${fix.length ? `\nYour previous answer failed these checks; fix every one:\n${fix.map((i) => `- ${i.lang ? `[${i.lang}] ` : ""}${i.where}: ${i.why}`).join("\n")}\n` : ""}${input.lessons?.length ? `\nWhat we learned from earlier pages (follow it):\n${input.lessons.map((l) => `- ${l}`).join("\n")}\n` : ""}
The research per country:
\`\`\`json
${JSON.stringify(input.research.map(countryBrief))}
\`\`\`

The structure to follow (the shape of an approved page of another trade: each "<N words>" is a text of about that length you write for THIS trade):
\`\`\`json
${ref}
\`\`\`

Reply with the complete trade pack as one JSON object in a \`\`\`json block and nothing after it.`;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

const GENERIC_HEADLINE = /\b(?:AI|digital|automation|automated|solutions?|software|technology|modern)\b/i;
const PROMISES = /\b(zero|guarantee[ds]?|never (?:miss|lose|again)|no more|always on time|every single|100\s?%)\b/i;
const OWN_NAMES = new Set(["legend partner", "legend circle", "persona"]);
const numKey = (n: string) => n.replace(/\s/g, "").replace(",", ".").replace(/\.0+$/, "");

/**
 * Claims a page may only make with a source (Javad's standing rules: no unsourced numbers, professional wording;
 * first real bakery pack 2026-12-31 had "€0.22/kg", "68% margin", "Trattoria La Pergola" and "zero missed orders").
 * Money and percentages must appear in the research; a proper name (two or more capitalised words inside a text) must appear in the
 * research or the glossary; a promised result is never allowed. English texts are checked (every language follows them).
 */
export function claimIssues(pack: TradePack, research: HubResearch[]): CultureIssue[] {
  const out: CultureIssue[] = [];
  const known = JSON.stringify(research).toLowerCase();
  const knownNums = new Set((known.match(/\d+(?:[.,]\d+)*/g) ?? []).map(numKey));
  const texts = textsOf(pack).map((t) => t.en);
  const numbers = new Set<string>();
  const names = new Set<string>();
  const promises = new Set<string>();
  for (const t of texts) {
    // money and percentages are claims about the market or a result: they need the research. Plain numbers are the
    // example shop's own data (quote 318, a 100 l buffer, follow-up on day 3, 7 and 14), as in the approved packs.
    for (const m of t.matchAll(/€\s?\d+(?:[.,]\d+)*|\d+(?:[.,]\d+)*\s?(?:%|€|eur\b|euros?\b|per ?cent)/gi)) {
      const n = numKey((m[0].match(/\d+(?:[.,]\d+)*/) ?? [""])[0]);
      if (!knownNums.has(n)) numbers.add(m[0].trim());
    }
    // a name of a business or person: capitalised words with a name particle ("La Pergola", "Forno Da Mario"), a
    // company form ("Rossi Srl"), or capitalised words in the middle of a sentence. Title-case labels ("Bread
    // Production", "Cost & Energy Sync") are headings, not names (bakery and glass, 2026-12-31).
    const words = t.split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w));
    const sentence = words.length >= 6 && words.filter((w) => /^[a-zà-ÿ]/.test(w)).length / words.length >= 0.5;
    for (const m of t.matchAll(/[A-Z][a-zà-ÿ'’]+(?:\s+(?:(?:di|del|della|da|la|le|il|lo|de|von|van|&)\s+)?[A-Z][a-zà-ÿ'’]+)+(?:\s+(?:Srl|S\.r\.l\.|SpA|GmbH|Ltd|AG|KG|Sas|Snc))?/g)) {
      const raw = m[0].replace(/['’]s$/, "");
      const before = t.slice(0, m.index).trimEnd();
      const opens = !before || /[.!?:·—–-]$/.test(before);
      const particle = /\s(?:La|Le|Il|Lo|Da|Di|Del|Della|De|Von|Van|El|Los|Las)\s/.test(` ${raw} `) || /\b(?:Srl|S\.r\.l\.|SpA|GmbH|Ltd|AG|KG|Sas|Snc)$/.test(raw);
      if (!particle && (opens || !sentence)) continue;
      // at the start of a text or sentence the first word is just capitalised ("Trattoria La Pergola" → "La Pergola")
      const name = opens ? raw.replace(/^\S+\s+/, "") : raw;
      if (!/^[A-Z]\S*\s+(?:\S+\s+)?[A-Z]/.test(name) || OWN_NAMES.has(name.toLowerCase())) continue;
      if (!known.includes(name.toLowerCase())) names.add(name);
    }
    const p = t.match(PROMISES);
    if (p) promises.add(t.length > 80 ? `${t.slice(0, 77)}…` : t);
  }
  if (numbers.size) out.push({ level: "error", lang: "en", where: "numbers", why: `numbers not in the research: ${[...numbers].slice(0, 8).join(", ")} (say it in words or use a researched figure)` });
  if (names.size) out.push({ level: "error", lang: "en", where: "names", why: `names not in the research: ${[...names].slice(0, 8).join(", ")} (use a role, e.g. "a customer", "a nearby firm", or drop it)` });
  // the swap test: a headline about "digital services / AI automation" fits every trade (dental practices DE 2027-01-01)
  const h1 = (pack as { hero?: { h1?: { en?: string } } }).hero?.h1?.en ?? "";
  if (GENERIC_HEADLINE.test(h1)) out.push({ level: "error", lang: "en", where: "headline", why: `the headline "${h1}" fits any trade: name a moment or pain of this trade's own work instead of digital services, AI or software` });
  if (promises.size) out.push({ level: "error", lang: "en", where: "promises", why: `promised results: ${[...promises].slice(0, 4).map((x) => `"${x}"`).join("; ")} (say what the service does, not a guaranteed outcome)` });
  return out;
}

/** Checks only the writer needs: another trade's text copied, a service we do not offer, a language missing. */
export function writerIssues(pack: TradePack, input: PackWriterInput, langs: string[]): CultureIssue[] {
  const out: CultureIssue[] = [];
  const shared = new Set((input.shared ?? []).map(norm));
  const refTexts = new Set(textsOf(input.reference).map((t) => norm(t.en)).filter((t) => t.length > 30 && !shared.has(t)));
  const copied = textsOf(pack).filter((t) => refTexts.has(norm(t.en)));
  if (copied.length) out.push({ level: "error", where: "texts", why: `${copied.length} text(s) copied from the reference trade: write this trade's own` });
  for (const m of pack.day.moments) if (!input.services.includes(m.service.ref)) out.push({ level: "error", where: "day", why: `service "${m.service.ref}" is not one we offer (use: ${input.services.join(", ")})` });
  for (const l of langs) {
    const missing = textsOf(pack).filter((t) => !(t as Record<string, string>)[l]?.trim()).length;
    if (missing) out.push({ level: "error", lang: l, where: "texts", why: `${missing} text(s) not written in this language` });
    if (!pack.slug[l]) out.push({ level: "error", lang: l, where: "address", why: "no address word in this language" });
  }
  // the same culture check the page gets before it may go public, per country × language the profile covers
  for (const r of input.research.filter((x) => x.voice)) {
    for (const l of langs.filter((x) => r.voice!.glossary.some((g) => g.term[x]))) {
      const doc = buildTradeDoc(pack, l);
      if (!doc) continue;
      const country = { voice: r.voice, media: [], overview: { text: (r.overview.text as Record<string, string>)[l] ?? "" } } as unknown as HubDoc;
      out.push(...cultureCheck(doc, country, r.country).filter((i) => i.where !== "trade reader").map((i) => ({ ...i, where: `${r.country} ${i.where}` })));
    }
  }
  return out;
}

/**
 * The scene objects are a picture aid, never a reason to refuse a pack: whatever form they came in ({"0": […]}, one
 * name per stage, unknown names), they are reduced to four lists of known objects, or left out (the page then picks
 * objects from the stage names). Bakery and glass 2026-12-31.
 */
export function tidyProps(raw: Record<string, unknown>): void {
  if (!Array.isArray(raw.segments)) return;
  const known = new Set<string>(SCENE_PROPS);
  for (const seg of raw.segments as Record<string, unknown>[]) {
    if (!seg || typeof seg !== "object" || seg.props === undefined) continue;
    const list = Array.isArray(seg.props) ? seg.props : seg.props && typeof seg.props === "object" ? Object.values(seg.props) : [];
    const stages = list.slice(0, 4).map((x) => (Array.isArray(x) ? x : [x]).map((y) => String(y).toLowerCase().trim()).filter((y) => known.has(y)).slice(0, 3));
    if (stages.length === 4 && stages.some((x) => x.length)) seg.props = stages;
    else delete seg.props;
  }
}

/**
 * Text slots in the wrong form: a plain string where a text per language belongs becomes {"en": …} (bakery 2026-12-31:
 * every stage written as a plain string), a text object where a plain value belongs gives its English. Only the form
 * is repaired; every check on the content still runs.
 */
export function repairPackShape(candidate: Record<string, unknown>) {
  let parsed = tradePackSchema.safeParse(candidate);
  for (let round = 0; round < 6 && !parsed.success; round++) {
    let fixed = 0;
    for (const i of parsed.error.issues) {
      if (i.code !== "invalid_type" || !i.path.length) continue;
      const parent = i.path.slice(0, -1).reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<PropertyKey, unknown>)[k as PropertyKey] : undefined), candidate) as Record<PropertyKey, unknown> | undefined;
      if (!parent || typeof parent !== "object") continue;
      const key = i.path[i.path.length - 1] as PropertyKey;
      const v = parent[key];
      if (i.expected === "object" && typeof v === "string") (parent[key] = { en: v }), fixed++;
      else if (i.expected === "string" && v && typeof v === "object" && typeof (v as { en?: unknown }).en === "string") (parent[key] = (v as { en: string }).en), fixed++;
    }
    if (!fixed) break;
    parsed = tradePackSchema.safeParse(candidate);
  }
  return parsed;
}

/**
 * A source's name, address, date and kind are one plain value each. The model sometimes writes the name per language
 * ({"en": "Istat", "it": "Istat"}, bakery pack 2026-12-31): the English one (or the first) is kept.
 */
export function plainSources(v: unknown): void {
  if (Array.isArray(v)) return v.forEach(plainSources);
  if (!v || typeof v !== "object") return;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (k === "sources" && Array.isArray(x)) {
      for (const src of x) {
        if (!src || typeof src !== "object") continue;
        const o = src as Record<string, unknown>;
        for (const f of ["name", "url", "date", "kind"]) {
          const val = o[f];
          if (val && typeof val === "object" && !Array.isArray(val)) {
            const m = val as Record<string, unknown>;
            const pick = typeof m.en === "string" ? m.en : Object.values(m).find((y) => typeof y === "string");
            if (pick !== undefined) o[f] = pick;
          }
        }
      }
    } else plainSources(x);
  }
}

/**
 * Address words must be plain lowercase-hyphenated letters (/fa-it/<section>/<word>). A word with accents loses them
 * ("pâtisserie" → "patisserie"); a word in a script without Latin letters (Persian, 2026-12-31 glass pack) uses the
 * English word, because the page itself is still in that language.
 */
export function addressWords(slug: unknown): unknown {
  if (!slug || typeof slug !== "object" || Array.isArray(slug)) return slug;
  const plain = (w: unknown) => (typeof w === "string" ? w.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : "");
  const out = Object.fromEntries(Object.entries(slug as Record<string, unknown>).map(([l, w]) => [l, plain(w)]));
  for (const l of Object.keys(out)) if (!out[l] && out.en) out[l] = out.en;
  return Object.fromEntries(Object.entries(out).filter(([, w]) => w));
}

/**
 * Writes one language into every text of a pack that lacks it, in one call: the texts go as a numbered list, the
 * answer is {"1": "…"}. The model gets that language's trade words, form of address and tone from the culture
 * profiles, and is told to write as people of the trade say it there, not to translate word for word.
 */
export async function fillLanguage(pack: TradePack, l: string, input: PackWriterInput, usage: { input: number; output: number }): Promise<number> {
  const missing = textsOf(pack).filter((t) => !(t as Record<string, string>)[l]?.trim());
  if (!missing.length) return 0;
  const voices = input.research.map((r) => r.voice).filter((v): v is NonNullable<typeof v> => !!v);
  const pick = (m: unknown) => (m && typeof m === "object" ? ((m as Record<string, string>)[l] ?? "") : "");
  const words = [...new Set(voices.flatMap((v) => v.glossary.filter((g) => g.term[l]).map((g) => `${g.term[l]}${g.means.en ? ` (${g.means.en})` : ""}`)))];
  const address = [...new Set(voices.map((v) => pick(v.address)).filter(Boolean))].join("; ");
  const tone = [...new Set(voices.map((v) => pick(v.tone)).filter(Boolean))].join("; ");
  const avoid = [...new Set(voices.flatMap((v) => v.avoid[l] ?? []))];
  const prompt = `You write the "${l}" version of an industry page for "${input.industry.name.en ?? input.industry.slug}" (Legend Partner sets up AI and digital services for small firms).
Write each text below in language "${l}" the way people in this trade say it in that language: their own words, not a word-for-word translation.
${words.length ? `Use these trade words where they fit: ${words.join(", ")}.` : ""}
${address ? `Address the reader: ${address}.` : ""}${tone ? ` Tone: ${tone}.` : ""}
${avoid.length ? `Never use: ${avoid.join(", ")}.` : ""}
Keep names, numbers, dates, law names and units exactly. Keep each text about as long as the English one.
Answer with one JSON object only, {"1": "...", "2": "...", ...}, one entry per number.

${missing.map((t, n) => `${n + 1}. ${t.en}`).join("\n")}`;
  const r = await llm().complete({ tier: "deep", maxTokens: 30000, effort: "medium", messages: [{ role: "user", content: prompt }] });
  usage.input += r.usage.input ?? 0;
  usage.output += r.usage.output ?? 0;
  let ans: Record<string, unknown> = {};
  try {
    ans = (extractJson(r.text) as Record<string, unknown>) ?? {};
  } catch {
    return 0;
  }
  let done = 0;
  missing.forEach((t, n) => {
    const v = ans[String(n + 1)];
    if (typeof v === "string" && v.trim()) ((t as Record<string, string>)[l] = v.trim()), done++;
  });
  return done;
}

/**
 * `deadline` = inside a time-limited run (the host ends a web request at 300 s): the pack is written in English in one
 * round with less thinking, so it arrives in time; the native languages follow in a run without that limit.
 */
/**
 * Test phase (Javad 2026-12-31: "write the text in English only for now, we are testing"): packs are written in
 * English only. Set to false to write every language the industry's sites need (each missing one via fillLanguage).
 */
export const PACK_WRITER = { englishOnly: true };

/** A fault in the wording of single texts, which a rewrite of those texts can fix. */
export const wordingFault = (i: CultureIssue) => (!i.lang || i.lang === "en") && /^(?:names|numbers|promises|headline)$|(?:^|\s)words$/.test(i.where);

/** The texts behind wording faults: the generic words, names and figures the issues list, and every promise. */
export function faultyTexts(pack: TradePack, issues: CultureIssue[]) {
  const terms: string[] = [];
  for (const i of issues) {
    const w = i.why.match(/^"([^"]+)" reads translated/);
    if (w) terms.push(w[1]);
    const list = i.why.match(/^(?:names|numbers) not in the research: (.*?) \((?:use|say)/);
    if (list) terms.push(...list[1].split(", "));
  }
  const low = terms.map((t) => t.toLowerCase()).filter(Boolean);
  const h1 = issues.some((i) => i.where === "headline") ? (pack as { hero?: { h1?: unknown } }).hero?.h1 : undefined;
  return { terms: [...new Set(terms)], texts: textsOf(pack).filter((t) => t === h1 || PROMISES.test(t.en) || low.some((x) => t.en.toLowerCase().includes(x))) };
}

/** Rewrites only the texts that carry a wording fault, in English; answers how many were replaced. */
export async function fixTexts(pack: TradePack, issues: CultureIssue[], input: PackWriterInput, usage: { input: number; output: number }): Promise<number> {
  const { terms, texts } = faultyTexts(pack, issues);
  if (!texts.length) return 0;
  const words = [...new Set(input.research.flatMap((r) => r.voice?.glossary.filter((g) => g.term.en).map((g) => g.term.en) ?? []))];
  const prompt = `These texts are from an industry page for "${input.industry.name.en ?? input.industry.slug}" (Legend Partner sets up AI and digital services for small firms). Rewrite each one so it keeps its meaning, its length and the trade's own words, with these faults gone:
- never use these words or names: ${terms.length ? terms.join(", ") : "(none listed)"}. A business, person or law we cannot source becomes a role or a plain description ("a customer", "the working-time rules"); a price or percentage becomes words ("a few cents a kilo").
- a headline names a moment or pain of this trade's own work, never "digital services", "AI", "automation", "solutions" or "software".
- no promised result ("zero …", "guaranteed", "never again", "no more", "100%", "always on time"): say what the service does.
${words.length ? `Trade words you may use: ${words.slice(0, 30).join(", ")}.` : ""}
Answer with one JSON object only, {"1": "...", "2": "...", ...}, one entry per number.

${texts.map((t, n) => `${n + 1}. ${t.en}`).join("\n")}`;
  const r = await llm().complete({ tier: "deep", maxTokens: 20000, effort: "medium", messages: [{ role: "user", content: prompt }] });
  usage.input += r.usage.input ?? 0;
  usage.output += r.usage.output ?? 0;
  let ans: Record<string, unknown> = {};
  try {
    ans = (extractJson(r.text) as Record<string, unknown>) ?? {};
  } catch {
    return 0;
  }
  let done = 0;
  texts.forEach((t, n) => {
    const v = ans[String(n + 1)];
    if (typeof v === "string" && v.trim()) ((t as Record<string, string>).en = v.trim()), done++;
  });
  return done;
}

export async function writeTradePack(input: PackWriterInput, maxRounds = 2, deadline?: number): Promise<PackWriterResult> {
  const langs = deadline || PACK_WRITER.englishOnly ? ["en"] : [...new Set(["en", ...input.langs])];
  if (deadline) maxRounds = 1;
  const usage = { input: 0, output: 0 };
  let fix: CultureIssue[] = [];
  let last: { pack: TradePack | null; issues: CultureIssue[] } = { pack: null, issues: [] };
  for (let round = 1; round <= maxRounds; round++) {
    const r = await llm().complete({ tier: "deep", maxTokens: 60000, effort: deadline ? "medium" : "high", ...(deadline ? { deadline } : {}), messages: [{ role: "user", content: packPrompt(input, langs, fix) }] });
    usage.input += r.usage.input ?? 0;
    usage.output += r.usage.output ?? 0;
    if (r.stop === "refusal") throw new Error("pack writer refused");
    if (r.stop === "max_tokens") throw new Error("pack answer was cut off (max_tokens)");
    let pack: TradePack;
    try {
      const raw = extractJson(r.text) as Record<string, unknown>;
      // the parts a model never decides: who the pack is for, the scene, pictures and the example business
      plainSources(raw);
      tidyProps(raw);
      const parsed = repairPackShape({ ...raw, slug: addressWords(raw.slug), industry: input.industry.slug, scene: "general", media: [], example: undefined });
      if (!parsed.success) {
        fix = [{ level: "error", where: "format", why: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }];
        last = { pack: null, issues: fix };
        continue;
      }
      pack = parsed.data;
    } catch {
      // say what came back (length and how it ends), so a cut-off or chatty answer can be told apart in the run log
      const t = r.text.trim();
      fix = [{ level: "error", where: "format", why: `the answer was not one valid JSON object (${t.length} chars, ends ${JSON.stringify(t.slice(-60))})` }];
      last = { pack: null, issues: fix };
      continue;
    }
    // a language the answer left half-written is written in its own, smaller call (glass and bakery 2026-12-31: one
    // answer in four languages left 55-89 texts out); each call writes in that language from the trade's own words
    if (!deadline)
      for (const l of langs.filter((x) => x !== "en")) {
        await fillLanguage(pack, l, input, usage);
        if (!pack.slug[l]) pack.slug[l] = pack.slug.en;
      }
    let issues = [...packIssues(pack), ...writerIssues(pack, input, langs), ...claimIssues(pack, input.research)];
    // wording faults (a generic word, a name, a figure or a promise) are fixed in the texts that carry them: a whole
    // new pack fixes one and brings in another (road haulage and glass 2026-12-31: three rounds, a new "Zero …" each time)
    for (let pass = 0; pass < 2 && issues.some((i) => i.level === "error") && issues.filter((i) => i.level === "error").every(wordingFault); pass++) {
      if (!(await fixTexts(pack, issues, input, usage))) break;
      issues = [...packIssues(pack), ...writerIssues(pack, input, langs), ...claimIssues(pack, input.research)];
    }
    last = { pack, issues };
    if (!issues.some((i) => i.level === "error")) return { pack, issues, rounds: round, usage };
    fix = issues.filter((i) => i.level === "error");
  }
  throw new Error(`pack not usable after ${maxRounds} round(s): ${last.issues.filter((i) => i.level === "error").map((i) => i.why).join("; ").slice(0, 400)}`);
}
