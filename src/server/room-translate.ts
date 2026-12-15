import { strFromU8, unzipSync } from "fflate";
import { eq, sql } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { organizations, roomMessages, rooms } from "@/db/schema";
import type { Llm } from "@/providers/llm";
import { type ChatAi, chatAi, chatModel } from "./chat-model";
import { maskContacts } from "./partner-rules";

/*
 * Translation in rooms (Javad 2026-12-15, "very important: accurate, for text AND files"). Everyone reads and writes
 * in their own language; the room shows each message in the reader's language with the original one click away.
 *
 * Accuracy, not fluency, comes first:
 *  - a business-translator prompt: same meaning and register, nothing added, dropped or softened;
 *  - numbers, amounts, dates, codes, links and our ⟦contact⟧ / ⟦name⟧ placeholders must come back unchanged: the
 *    result is checked and translated again once if anything moved; if it still differs the reader sees
 *    "check the original" next to it;
 *  - files (PDF, Word, text) get a translated copy beside the original, never instead of it.
 * The model is the chat model (Cockpit › API & connections): a free tier only translates for demo/test companies,
 * a paid model (or Claude) for everyone. Each translation is stored once and reused.
 */

export const LANG_NAMES: Record<string, string> = { en: "English", it: "Italian", de: "German", fa: "Persian (Farsi)", fr: "French", es: "Spanish" };
const name = (l: string) => LANG_NAMES[l] ?? l;
export const MAX_FILE_CHARS = 40_000;
const CHUNK = 5_000;

export type TranslateState = "on" | "paid" | "off";

/** The model for this room, or why there is none: "paid" = only a paid model may read this company's messages. */
export async function roomAi(db: DbOrTx, orgId: string): Promise<{ ai: ChatAi | null; state: TranslateState }> {
  const [org] = await db.select({ demo: organizations.demo }).from(organizations).where(eq(organizations.id, orgId));
  const ai = await chatAi(db, { demo: Boolean(org?.demo) });
  if (ai) return { ai, state: "on" };
  const m = await chatModel(db);
  return { ai: null, state: m.on && m.connected && !m.personalDataOk ? "paid" : "off" };
}

const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC = "٠١٢٣٤٥٦٧٨٩";
const latin = (s: string) => s.replace(/[۰-۹٠-٩]/g, (d) => String(PERSIAN.includes(d) ? PERSIAN.indexOf(d) : ARABIC.indexOf(d)));

/** What must survive a translation unchanged: every number (separators ignored) and every placeholder. */
export function invariants(text: string) {
  const nums = (latin(text).match(/\d[\d.,'’]*\d|\d/g) ?? []).map((n) => n.replace(/[.,'’]/g, "")).sort();
  const tokens = (text.match(/⟦[^⟧]+⟧/g) ?? []).sort();
  const links = (text.match(/https?:\/\/\S+/g) ?? []).sort();
  return { nums, tokens, links };
}

/** Empty when the translation kept every invariant; otherwise what changed (fed back to the model once). */
export function lostIn(src: string, out: string) {
  const a = invariants(src);
  const b = invariants(out);
  const missing = (x: string[], y: string[]) => {
    const left = [...y];
    return x.filter((v) => {
      const i = left.indexOf(v);
      if (i < 0) return true;
      left.splice(i, 1);
      return false;
    });
  };
  return [...missing(a.nums, b.nums), ...missing(a.tokens, b.tokens), ...missing(a.links, b.links)];
}

export function translatePrompt(from: string, to: string) {
  return [
    `You are a professional translator of business messages between a company and its supplier. Translate from ${name(from)} into ${name(to)}.`,
    "Rules:",
    "- Keep the exact meaning, tone and level of formality. Never add, drop, soften, summarise or explain anything.",
    "- Keep every number, amount, currency, unit, date, percentage, product or part code, VAT or order number and link exactly as written, in Western digits.",
    "- Keep placeholders such as ⟦contact⟧ and ⟦name⟧ exactly as they are.",
    "- Keep line breaks, lists and headings.",
    "- Use the usual business and technical terms of the target language (e.g. firm price vs. estimate, delivery, acceptance, invoice).",
    "- Words already in the target language, brand names and software names stay as they are.",
    "Answer with the translation only, no notes and no quotes.",
  ].join("\n");
}

/** One accurate translation: checked, translated again once if a number or placeholder moved. */
export async function translateText(llm: Llm, text: string, from: string, to: string): Promise<{ text: string; check: boolean }> {
  if (!text.trim() || from === to) return { text, check: false };
  const ask = async (extra?: string) =>
    (
      await llm.complete({
        system: translatePrompt(from, to),
        messages: [{ role: "user", content: extra ? `${extra}\n\n${text}` : text }],
        maxTokens: Math.min(8000, 400 + Math.ceil(text.length / 2)),
        tier: "standard",
        personalData: true,
        timeoutMs: 45_000,
      })
    ).text.trim();
  let out = await ask();
  let lost = lostIn(text, out);
  if (lost.length) {
    out = await ask(`Your previous translation changed or dropped these exactly-kept items: ${lost.join(", ")}. Translate again and keep them exactly.`);
    lost = lostIn(text, out);
  }
  return { text: out, check: lost.length > 0 };
}

/** Saves one translation without touching the others (two readers may translate at the same moment). */
async function store(db: DbOrTx, messageId: string, add: Record<string, string>) {
  await db.update(roomMessages).set({ translations: sql`${roomMessages.translations} || ${JSON.stringify(add)}::jsonb` }).where(eq(roomMessages.id, messageId));
}

export const tKey = (field: string, lang: string) => `${field}:${lang}`;

/**
 * Makes sure the given messages read in `lang`: what is missing is translated now (newest first, at most `max`, so a
 * page never waits long). Returns the room's translation state for the notice under the messages.
 */
export async function ensureTranslations(db: Db, orgId: string, items: { id: string; field: string; text: string; from: string | null; translations: Record<string, string> }[], lang: string, max = 8) {
  const todo = items.filter((i) => i.from && i.from !== lang && i.text.trim() && !(tKey(i.field, lang) in i.translations)).slice(-max);
  const { ai, state } = await roomAi(db, orgId);
  if (!todo.length || !ai) return { state, done: {} as Record<string, { text: string; check: boolean }> };
  const done: Record<string, { text: string; check: boolean }> = {};
  for (const i of todo) {
    const r = await translateText(ai.llm, i.text, i.from!, lang).catch(() => null);
    if (!r) continue;
    done[`${i.id}|${tKey(i.field, lang)}`] = r;
    await store(db, i.id, { [tKey(i.field, lang)]: r.text, ...(r.check ? { [`!${tKey(i.field, lang)}`]: "1" } : {}) });
  }
  return { state, done };
}

/* ───────────── Files ───────────── */

const TEXT_TYPES = /^(text\/|application\/(json|csv|xml|xhtml\+xml))/;
const TEXT_EXT = /\.(txt|csv|md|json|html?|xml|tsv)$/i;
const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&");

/** The readable text of a file we can translate (PDF, Word .docx, OpenDocument .odt, plain text), or null. */
export async function fileText(bytes: Uint8Array, fileName: string, type: string): Promise<string | null> {
  try {
    if (type === "application/pdf" || /\.pdf$/i.test(fileName)) {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const { text } = await extractText(pdf, { mergePages: false });
      const pages = (Array.isArray(text) ? text : [text]).map((t) => t.replace(/[ \t]+\n/g, "\n").trim());
      return pages.join("\n\n").trim() || null;
    }
    if (/\.(docx|odt)$/i.test(fileName) || /wordprocessingml|opendocument\.text/.test(type)) {
      const files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" || f.name === "content.xml" });
      const xml = strFromU8(files["word/document.xml"] ?? files["content.xml"] ?? new Uint8Array());
      if (!xml) return null;
      const text = xml
        .replace(/<w:tab\/>|<text:tab\/>/g, "\t")
        .replace(/<w:br\/>|<text:line-break\/>/g, "\n")
        .replace(/<\/w:p>|<\/text:p>|<\/text:h>/g, "\n")
        .replace(/<[^>]+>/g, "");
      return decode(text).replace(/\n{3,}/g, "\n\n").trim() || null;
    }
    if (TEXT_TYPES.test(type) || TEXT_EXT.test(fileName)) {
      const t = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      return (/html/.test(type) || /\.html?$/i.test(fileName) ? decode(t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/p>|<\/h\d>|<\/li>/gi, "\n").replace(/<[^>]+>/g, "")) : t).trim() || null;
    }
  } catch {
    return null;
  }
  return null;
}

/** Paragraph-sized pieces of at most CHUNK characters, so each translation stays precise. */
export function chunks(text: string, size = CHUNK) {
  const out: string[] = [];
  let cur = "";
  for (const para of text.split(/\n{2,}/)) {
    const p = para.length > size ? para.match(new RegExp(`[\\s\\S]{1,${size}}`, "g"))! : [para];
    for (const piece of p) {
      if (cur && cur.length + piece.length + 2 > size) {
        out.push(cur);
        cur = "";
      }
      cur = cur ? `${cur}\n\n${piece}` : piece;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * A translated copy of a file's text. Contacts are masked for a reader on the other side (a file cannot be edited by
 * our filter, but its copy can). Returns null when the file has no readable text (a scan or a picture).
 */
export async function translateFile(llm: Llm, input: { bytes: Uint8Array; name: string; type: string; from: string; to: string; mask: boolean }) {
  let text = await fileText(input.bytes, input.name, input.type);
  if (!text) return null;
  const cut = text.length > MAX_FILE_CHARS;
  if (cut) text = text.slice(0, MAX_FILE_CHARS);
  if (input.mask) text = maskContacts(text, "⟦contact⟧").shown;
  const parts: string[] = [];
  let check = false;
  for (const c of chunks(text)) {
    const r = await translateText(llm, c, input.from, input.to);
    parts.push(r.text);
    check ||= r.check;
  }
  return { text: parts.join("\n\n"), cut, check };
}

/** The room of a message, for the language and model checks. */
export async function roomOfMessage(db: DbOrTx, messageId: string) {
  const [r] = await db.select({ m: roomMessages, room: rooms }).from(roomMessages).innerJoin(rooms, eq(rooms.id, roomMessages.roomId)).where(eq(roomMessages.id, messageId));
  return r ?? null;
}
