import { extractJson, llm, llmEnabled } from "@/providers/llm";
import { LOCALES } from "@/config/locales";
import { type HubResearch, researchSchema } from "@/server/hubs";

/*
 * Research step of the hub-builder: Claude re-checks every rule and deadline on the web, adds recent news and
 * returns the same research format. Off until an AI model with web search is connected (src/providers/llm); until then research files are written
 * by hand (or in a Claude session) and the rest of the pipeline is identical.
 */

export const researchEnabled = () => llmEnabled({ webSearch: true });

/** English plus the country's own languages; Persian and the rest come from the translation step. */
const langs = (country: string) => [...new Set(["en", ...Object.values(LOCALES).filter((l) => l.country === country).map((l) => l.lang)])];

const learned = (lessons: string[]) => (lessons.length ? `\nWhat we learned from earlier rounds (follow it):${lessons.map((l) => `\n- ${l}`).join("")}\n` : "");

const VOICE_FIELDS = `address (formal/informal per language), tone, glossary (at least 8 terms the trade itself uses, each {"term": {<lang>: word}, "means": {"en": meaning}, "required": true for the words a page must use}), roles, documents, trust (what makes them trust a supplier), avoid ({<lang>: [words that read translated or generic]}), pictures {"show": {"en": ...}, "avoid": {"en": ...}} (what real workplaces of this trade in this country look like). Texts are {<lang>: text} objects with "en" always present; lists are arrays. Never fill "reviewed": only a person from the trade sets it.`;

const instructions = (prev: HubResearch, today: string, lessons: string[] = [], part: "all" | "facts" = "all") => `You keep the industry hub "${prev.industry}" (NACE ${prev.nace.join(", ")}) for country ${prev.country} up to date.
Today is ${today}. Below is the current research file. Using web search:
1. Re-check every deadline and rule. Keep only items you can confirm from an official source (EU, ministry, agency, official gazette) or from two independent publishers. Correct dates, rates and thresholds that changed. Drop items whose date passed more than 30 days ago.
2. Add new rules, incentives or deadlines from the last 60 days that matter to small firms of this trade in this country.
3. Replace news with up to 5 items from the last 60 days. Link the original publisher; write our own one-line takeaway, never copy their text.
4. Keep pains, solutions, hook and kpi unless the evidence changed. Every hook option tag must still match deadline tags.
5. Every text needs ${langs(prev.country).map((l) => `"${l}"`).join(" and ")} (other languages are translated later); write it for a busy business owner, short and concrete, no hype. Write it natively in each language, never translated word for word.
${part === "facts" ? '6. Leave "voice" out of your answer: it is researched in its own step.' : `6. Culture and language profile ("voice"): how people of this trade in this country really talk and decide. If it is missing, research it (trade press, association sites, job ads, forums of the trade, in the country's language); otherwise keep it and correct only what you can show is wrong. Fields: ${VOICE_FIELDS}`}
Shapes for lists that are still empty: pains [{"text": {lang}, "sources": [source]}], solutions [{"title": {lang}, "outcome": {lang}}], deadlines [{"id", "tags": [..], "date": "YYYY-MM-DD" | null, "title": {lang}, "what": {lang}, "offer": {lang}, "sources": [source]}], news [{"date", "publisher", "url", "title": {lang}, "takeaway": {lang}}]; overview {"text": {lang}, "sources": [source]}.
Sources: {name, url, date (YYYY-MM-DD, the day you read it), kind: "official" | "press" | "association"}.
${learned(lessons)}Reply with the complete updated file as one JSON object in a \`\`\`json block, same fields as the input, and nothing after it.

\`\`\`json
${JSON.stringify(part === "facts" ? { ...prev, voice: undefined } : prev, null, 1)}
\`\`\``;

const voiceInstructions = (prev: HubResearch, today: string) => `For small firms of the trade "${prev.industry}" (NACE ${prev.nace.join(", ")}) in country ${prev.country}, research how people of this trade really talk and decide: trade press, association sites, job ads and forums of the trade, in the country's language (${langs(prev.country).join(", ")}). Today is ${today}.
Reply with ONE JSON object in a \`\`\`json block, nothing after it, with these fields: ${VOICE_FIELDS}`;

export type ResearchResult = { research: HubResearch; usage: { input: number; output: number; searches: number } };

/**
 * Inside a time-limited run (the host ends a web request at 300 s) the research comes in two smaller answers:
 * the facts first, the culture profile ("voice") in a later run with researchVoice. Without a time limit, one answer.
 */
export async function researchHub(prev: HubResearch, now = new Date(), lessons: string[] = [], deadline?: number): Promise<ResearchResult> {
  const today = now.toISOString().slice(0, 10);
  const model = llm();
  const r = await model.complete({
    maxTokens: 64000,
    thinking: true,
    // inside a time-limited run (host request) think less, so the answer arrives in time
    effort: deadline ? "medium" : "high",
    ...(deadline ? { deadline } : {}),
    // inside a time-limited run fewer searches, so the answer arrives in time
    webSearch: { maxUses: deadline ? 10 : 25 },
    messages: [{ role: "user", content: instructions(prev, today, lessons, deadline ? "facts" : "all") }],
  });
  if (r.stop === "refusal") throw new Error("research refused by the model");
  if (r.stop === "max_tokens") throw new Error("research answer was cut off (max_tokens)");
  // facts without a web search are the model's memory: dates, deadlines and sources made up (dental practices DE,
  // 2027-01-01: search quota used up, a billing deadline and homepage "sources" came back). Try again next run.
  if (/no web search/.test(r.model)) throw new Error(`research needs a web search and the search quota is used up (${r.model}); it runs again next time`);
  const answer = normalise(extractJson(r.text)) as Record<string, unknown>;
  // a facts-only answer keeps the culture profile it had (researchVoice fills a missing one)
  if (deadline) answer.voice = prev.voice;
  const parsed = repairShape({ ...answer, researchedAt: today, researcher: `hub-builder research step (${r.model})` });
  if (!parsed.success) throw new Error(`research answer has the wrong shape: ${parsed.error.issues.slice(0, 4).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  const research = parsed.data;
  // the check's notes stay with the research, so the person sees what it caught
  if (parsed.dropped.length) research.researcher += ` · check dropped ${parsed.dropped.join("; ")}`;
  if (research.industry !== prev.industry || research.country !== prev.country) throw new Error("research answered for another hub");
  // a trade reader's review is a person's act: the model can never add or keep one it was not given
  if (research.voice) research.voice = { ...research.voice, reviewed: prev.voice?.reviewed ?? {} };
  return { research, usage: r.usage };
}

/** The culture profile on its own: a smaller answer that fits a time-limited run. */
export async function researchVoice(prev: HubResearch, now = new Date(), deadline?: number): Promise<ResearchResult> {
  const today = now.toISOString().slice(0, 10);
  const r = await llm().complete({
    maxTokens: 16000,
    thinking: true,
    effort: deadline ? "medium" : "high",
    ...(deadline ? { deadline } : {}),
    webSearch: { maxUses: deadline ? 6 : 12 },
    messages: [{ role: "user", content: voiceInstructions(prev, today) }],
  });
  if (r.stop === "refusal") throw new Error("voice research refused by the model");
  if (r.stop === "max_tokens") throw new Error("voice answer was cut off (max_tokens)");
  const raw = extractJson(r.text) as Record<string, unknown>;
  const voice = (raw && typeof raw === "object" && "voice" in raw ? raw.voice : raw) as Record<string, unknown>;
  const n = normalise({ country: prev.country, voice }) as Record<string, unknown>;
  const parsed = repairShape({ ...prev, voice: { ...(n.voice as object), reviewed: prev.voice?.reviewed ?? {} } });
  if (!parsed.success) throw new Error(`voice answer has the wrong shape: ${parsed.error.issues.slice(0, 4).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  return { research: { ...parsed.data, researcher: `${prev.researcher} · voice (${r.model})` }, usage: r.usage };
}

const langMap = (v: unknown): v is Record<string, string> => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "string");
const asText = (v: unknown) => (typeof v === "string" ? { en: v } : v);

/** Small shape slips models make on a new site's empty lists (a pain as a plain sentence or a bare language map); everything else is left to the check. */
export function normalise(raw: unknown) {
  if (!raw || typeof raw !== "object") return raw as object;
  const r = { ...(raw as Record<string, unknown>) };
  if (Array.isArray(r.pains)) {
    r.pains = r.pains.map((p) => {
      if (typeof p === "string" || langMap(p)) return { text: asText(p), sources: [] };
      const o = p as Record<string, unknown>;
      const text = o.text ?? o.pain ?? o.title ?? o.description;
      return { ...o, text: asText(text), sources: Array.isArray(o.sources) ? o.sources : [] };
    });
  }
  if (r.voice && typeof r.voice === "object") {
    const v = { ...(r.voice as Record<string, unknown>) };
    const lang = String(r.country ?? "en").toLowerCase() === "gb" ? "en" : String(r.country ?? "en").toLowerCase();
    // a glossary written as a map {"lievito madre": "sourdough starter"} or with other field names
    if (v.glossary && typeof v.glossary === "object" && !Array.isArray(v.glossary)) v.glossary = Object.entries(v.glossary as object).map(([term, means]) => ({ term, means }));
    if (Array.isArray(v.glossary)) {
      v.glossary = v.glossary.map((g) => {
        if (typeof g === "string") return { term: { [lang]: g }, means: { en: g } };
        const o = { ...(g as Record<string, unknown>) };
        const term = o.term ?? o.word ?? o[lang] ?? o.local;
        const means = o.means ?? o.meaning ?? o.definition ?? o.en ?? o.explanation;
        return { ...o, term: typeof term === "string" ? { [lang]: term } : term, means: typeof means === "string" ? { en: means } : means };
      });
    }
    // roles and documents written as objects ({"title": {...}, "responsibility": {...}}): the name, with what it is in brackets
    for (const k of ["roles", "documents"]) {
      if (!Array.isArray(v[k])) continue;
      v[k] = (v[k] as unknown[]).map((x) => {
        if (!x || typeof x !== "object" || Array.isArray(x) || "en" in x) return x;
        const o = x as Record<string, unknown>;
        const main = o.title ?? o.name ?? o.role ?? o.document ?? o.term;
        const more = o.responsibility ?? o.description ?? o.what ?? o.purpose ?? o.means;
        const asMap = (m: unknown) => (typeof m === "string" ? { en: m } : m && typeof m === "object" && !Array.isArray(m) ? (m as Record<string, unknown>) : null);
        const a = asMap(main);
        if (!a) return x;
        const b = asMap(more) ?? {};
        return Object.fromEntries(Object.entries(a).filter(([, t]) => typeof t === "string").map(([l, t]) => [l, typeof b[l] === "string" && b[l] ? `${t} (${b[l]})` : t]));
      });
    }
    r.voice = v;
  }
  if (r.overview && typeof r.overview === "object" && !("text" in (r.overview as object)) && langMap(r.overview)) r.overview = { text: r.overview, sources: [] };
  if (Array.isArray(r.solutions)) r.solutions = r.solutions.map((x) => (x && typeof x === "object" ? { ...(x as object), title: asText((x as { title?: unknown }).title), outcome: asText((x as { outcome?: unknown }).outcome) } : x));
  return r;
}

/**
 * Text slots written as a plain string ("tone": "formal") become an English text ({en}), and a missing list of sources
 * becomes empty; repeated until the check finds nothing of that kind. Anything else is left for the check to name.
 */
export function repairShape(input: Record<string, unknown>) {
  let parsed = researchSchema.safeParse(input);
  for (let round = 0; round < 4 && !parsed.success; round++) {
    let fixed = 0;
    for (const i of parsed.error.issues) {
      if (i.code !== "invalid_type" || !i.path.length) continue;
      const parent = i.path.slice(0, -1).reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<PropertyKey, unknown>)[k as PropertyKey] : undefined), input) as Record<PropertyKey, unknown> | undefined;
      if (!parent || typeof parent !== "object") continue;
      const key = i.path[i.path.length - 1] as PropertyKey;
      const v = parent[key];
      if (i.expected === "object" && typeof v === "string") (parent[key] = { en: v }), fixed++;
      else if (i.expected === "object" && Array.isArray(v) && v.every((x) => typeof x === "string")) (parent[key] = { en: v.join("; ") }), fixed++;
      // a text written only in the country's language ({"de": "Sie"}): the texts need English too, so it is copied
      // there until the translation step writes it (dental practices DE, 2026-12-31)
      else if (i.expected === "string" && v === undefined && key === "en" && Object.values(parent).some((x) => typeof x === "string" && x)) (parent.en = Object.values(parent).find((x) => typeof x === "string" && x)), fixed++;
      // a text in one language written as a list ("roles": {"de": ["Glaser", "Monteur"]}) becomes one line
      else if (i.expected === "string" && Array.isArray(v) && v.every((x) => typeof x === "string")) (parent[key] = v.join(", ")), fixed++;
      else if (i.expected === "array" && v === undefined && key === "sources") (parent[key] = []), fixed++;
      // a list written as one sentence ("trust": "references from nearby shops") becomes a list of one
      else if (i.expected === "array" && (typeof v === "string" || (v && typeof v === "object" && !Array.isArray(v)))) (parent[key] = [v]), fixed++;
    }
    if (!fixed) break;
    parsed = researchSchema.safeParse(input);
  }
  // what still fails inside a list (a deadline without its offer, a news item without a link) is dropped and named;
  // the rest of the answer is kept, so one broken item does not throw away a whole research run
  const dropped: string[] = [];
  for (let round = 0; round < 3 && !parsed.success; round++) {
    const bad = new Map<string, Set<number>>();
    for (const i of parsed.error.issues) {
      const [list, idx] = i.path;
      if (typeof list === "string" && DROPPABLE.has(list) && typeof idx === "number") bad.set(list, (bad.get(list) ?? new Set()).add(idx));
    }
    if (!bad.size) break;
    for (const [list, idxs] of bad) {
      dropped.push(`${list} ${[...idxs].map((n) => n + 1).join(",")}`);
      input[list] = (input[list] as unknown[]).filter((_, n) => !idxs.has(n));
    }
    parsed = researchSchema.safeParse(input);
  }
  return Object.assign(parsed, { dropped });
}
const DROPPABLE = new Set(["pains", "deadlines", "news", "solutions", "media"]);
