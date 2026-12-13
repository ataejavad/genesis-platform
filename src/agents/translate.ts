import { z } from "zod";
import { extractJson, llm, llmEnabled } from "@/providers/llm";

/*
 * Translator (hub factory step 3, 2026-12-11): fills the languages an industry site is published in, from English.
 * One batch per language, light model tier (most free quota), every string cached so a repeat costs nothing.
 * Guard: a translation whose numbers differ from the source is dropped (the page shows English there) — a translation
 * must never add, drop or change a figure, date or rate. Pure helpers here; the cache and budget live in hub-factory.ts.
 */

export const translateEnabled = () => llmEnabled();

type Text = Record<string, string> & { en: string };

/** A research text: {en: "...", it: "...", …} with two-letter keys and string values only. */
const isText = (v: unknown): v is Text =>
  !!v && typeof v === "object" && !Array.isArray(v) && typeof (v as Record<string, unknown>).en === "string" && Object.entries(v).every(([k, x]) => /^[a-z]{2}$/.test(k) && typeof x === "string");

/** Every translatable text in a research file (nested objects and arrays), in a stable order. */
export function textsOf(obj: unknown, out: Text[] = []): Text[] {
  if (isText(obj)) {
    out.push(obj);
    return out;
  }
  if (Array.isArray(obj)) obj.forEach((x) => textsOf(x, out));
  else if (obj && typeof obj === "object") Object.entries(obj as Record<string, unknown>).filter(([k]) => k !== "sources" && k !== "kpi").forEach(([, v]) => textsOf(v, out));
  return out;
}

/** Languages (of `want`) that at least one non-empty text still lacks. */
export function missingLangs(research: unknown, want: string[]) {
  const texts = textsOf(research).filter((t) => t.en.trim());
  return want.filter((l) => l !== "en" && texts.some((t) => !t[l]?.trim()));
}

/** Figures in a text (digits with . or , inside), order-free, so "1.000" and "1,000" count as the same figure. */
export const figuresOf = (s: string) => (s.match(/\d+(?:[.,  ]\d+)*/g) ?? []).map((n) => n.replace(/[.,  ]/g, "")).sort().join(" ");
export const sameFigures = (a: string, b: string) => figuresOf(a) === figuresOf(b);

const LANG_NAME: Record<string, string> = { it: "Italian", de: "German", fa: "Persian (Farsi)", en: "English", fr: "French", es: "Spanish" };
const STYLE: Record<string, string> = {
  it: "Address the reader as 'voi'. Plain words for a small-business owner (impresa, titolare).",
  de: "Address the reader as 'Sie'. Plain words for a small-business owner (Betrieb, Inhaber).",
  fa: "Address the reader as 'شما'. Plain, professional Persian. Write every number with Western digits (0-9), so the figure check can compare it.",
};

/** Words that stay as they are in every language. */
export const KEEP = ["Legend Partner", "Persona", "NACE", "APQC", "CBAM", "F-gas", "Conto Termico", "iperammortamento", "Transizione 5.0", "SDI", "GEG", "EU AI Act", "GDPR", "NIS2"];

export const translatePrompt = (lang: string, items: string[]) => `Translate each English text into ${LANG_NAME[lang] ?? lang} for an industry website.
Rules:
- Same meaning, same facts. Never add, drop or change a number, date, percentage, amount or law name.
- Keep these words exactly as they are: ${KEEP.join(", ")}.
- Short and concrete, no hype. ${STYLE[lang] ?? ""}
- Keep the same order. Reply with one JSON array of ${items.length} strings in a \`\`\`json block and nothing after it.

\`\`\`json
${JSON.stringify(items, null, 1)}
\`\`\``;

export type Translator = (lang: string, items: string[]) => Promise<{ texts: string[]; model: string }>;

/** The default translator: one call on the light model tier. */
export const modelTranslator: Translator = async (lang, items) => {
  const r = await llm().complete({ tier: "light", maxTokens: Math.min(16000, 400 + items.join(" ").length * 2), messages: [{ role: "user", content: translatePrompt(lang, items) }], timeoutMs: 120_000 });
  if (r.stop !== "end") throw new Error(`translation ${r.stop}`);
  const texts = z.array(z.string()).length(items.length).parse(extractJson(r.text, "["));
  return { texts, model: r.model };
};

export type CacheIo = { get: (lang: string, en: string) => Promise<string | null>; put: (lang: string, en: string, text: string, model: string) => Promise<void> };

/**
 * Fills the missing languages of a research file in place (a copy is returned). Returns what was filled, what came
 * from the cache and what was dropped by the figure check.
 */
export async function translateResearch<T>(research: T, langs: string[], t: Translator, cache: CacheIo, maxPerBatch = 60) {
  const copy = structuredClone(research);
  const texts = textsOf(copy).filter((x) => x.en.trim());
  const stats = { filled: 0, cached: 0, dropped: 0, calls: 0, model: "" };
  for (const lang of langs) {
    const todo = texts.filter((x) => !x[lang]?.trim());
    const pending: Text[] = [];
    for (const x of todo) {
      const hit = await cache.get(lang, x.en);
      if (hit && sameFigures(x.en, hit)) {
        x[lang] = hit;
        stats.cached++;
      } else pending.push(x);
    }
    for (let i = 0; i < pending.length; i += maxPerBatch) {
      const batch = pending.slice(i, i + maxPerBatch);
      const unique = [...new Set(batch.map((x) => x.en))];
      const { texts: out, model } = await t(lang, unique);
      stats.calls++;
      stats.model = model;
      const byEn = new Map(unique.map((en, k) => [en, out[k]?.trim() ?? ""]));
      for (const x of batch) {
        const tr = byEn.get(x.en) ?? "";
        if (!tr || !sameFigures(x.en, tr)) {
          stats.dropped++;
          continue;
        }
        x[lang] = tr;
        stats.filled++;
      }
      for (const [en, tr] of byEn) if (tr && sameFigures(en, tr)) await cache.put(lang, en, tr, model);
    }
  }
  return { research: copy, stats };
}
