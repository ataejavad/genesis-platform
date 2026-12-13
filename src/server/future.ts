import { and, desc, eq, gte, inArray, like, lt, sql } from "drizzle-orm";
import { type FutureDoc, type FutureInput, type FuturePiece, futureDocSchema, futureWriterEnabled, writeFuture } from "@/agents/future-writer";
import { modelTranslator, translateEnabled, translateResearch, type Translator } from "@/agents/translate";
import { FUTURE, FUTURE_AXES, type FutureAxis } from "@/config/future";
import { LOCALES } from "@/config/locales";
import { liveOf } from "@/lib/catalog";
import type { Db, DbOrTx } from "@/db";
import { approvals, checkups, contentItems, leads } from "@/db/schema";
import type { Actor } from "./actor";
import { agentStatus, runAgent, spentEur } from "./agents";
import { getCatalog } from "./catalog";
import { createDraft } from "./content";
import { cacheGet, cacheKey, cachePut } from "./llm-cache";
import { planEnv } from "./crm";
import { romeDay } from "./orchestrator";

/*
 * Future research (Insights › Future research, Javad 2026-12-13). Pieces are content items of type "future" with slug
 * "future/<name>" and a JSON body (FutureDoc), one row per language:
 *   daily 10:30 future.drafts  1. every approved English piece missing a language → translated (figures checked) → draft;
 *                                 a translation with the approved piece's figures and sources publishes by itself (content-risk.ts)
 *                              2. at most every FUTURE.everyDays, and only when no English piece waits for Javad: the
 *                                 future writer drafts one new English piece on the next research area → approval on his phone
 * Without a model with web search nothing is written: research without sources is never published (no rule-based fallback).
 * KPI (value filter): newsletter subscribers, leads and check-ups whose source is a future page (?from=future-…).
 */

const DAY = 864e5;
export const FUTURE_PREFIX = "future/";
const ACTOR: Actor = { type: "system", id: "future-writer" };
const langOf = (locale: string) => locale.slice(0, 2);

export function parseFutureDoc(body: string): FutureDoc | null {
  try {
    const r = futureDocSchema.safeParse(JSON.parse(body));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** Reading time of a piece in minutes (≈180 words a minute for business text; Persian counted the same way). */
export function readingMinutes(doc: FutureDoc) {
  const text = [doc.lead, ...doc.signals.map((s) => s.text), ...doc.scenario, ...doc.impact.flatMap((x) => [x.t, x.d]), ...doc.actions.flatMap((x) => [x.t, x.d])].join(" ");
  return Math.max(2, Math.round(text.split(/\s+/).length / 180));
}

export type FutureItem = { slug: string; title: string; summary: string | null; publishedAt: Date | null; doc: FutureDoc; minutes: number };

/** Published future pieces in one language, newest first (pieces whose body cannot be read are left out). */
export async function listFuture(db: Db, locale: string, axis?: FutureAxis | null): Promise<FutureItem[]> {
  const rows = await db
    .select({ slug: contentItems.slug, title: contentItems.title, summary: contentItems.summary, body: contentItems.body, publishedAt: contentItems.publishedAt })
    .from(contentItems)
    .where(and(eq(contentItems.locale, locale), eq(contentItems.type, "future"), eq(contentItems.status, "published")))
    .orderBy(desc(contentItems.publishedAt));
  return rows.flatMap((r) => {
    const doc = parseFutureDoc(r.body);
    if (!doc || (axis && doc.axis !== axis)) return [];
    return [{ slug: r.slug.slice(FUTURE_PREFIX.length), title: r.title, summary: r.summary, publishedAt: r.publishedAt, doc, minutes: readingMinutes(doc) }];
  });
}

/** One published piece by its short name (without "future/"). */
export async function getFuture(db: Db, locale: string, name: string) {
  const [r] = await db.select().from(contentItems).where(and(eq(contentItems.locale, locale), eq(contentItems.slug, `${FUTURE_PREFIX}${name}`), eq(contentItems.type, "future"), eq(contentItems.status, "published")));
  const doc = r ? parseFutureDoc(r.body) : null;
  return r && doc ? { ...r, doc, minutes: readingMinutes(doc) } : null;
}

/* ───────────── translations of approved pieces ───────────── */

type T = { en: string } & Record<string, string>;
const t = (s: string): T => ({ en: s });

/** The texts of a piece as {en} objects (sources stay as they are: names, titles and URLs are not translated). */
export function toTexts(title: string, summary: string, d: FutureDoc) {
  return {
    title: t(title),
    summary: t(summary),
    lead: t(d.lead),
    signals: d.signals.map((s) => t(s.text)),
    scenario: d.scenario.map(t),
    impact: d.impact.map((x) => ({ t: t(x.t), d: t(x.d) })),
    actions: d.actions.map((x) => ({ t: t(x.t), d: t(x.d) })),
  };
}

/** The piece in one language, or null when the translator left any text out (a half-translated page is never drafted). */
export function fromTexts(x: ReturnType<typeof toTexts>, lang: string, d: FutureDoc) {
  const all = [x.title, x.summary, x.lead, ...x.signals, ...x.scenario, ...x.impact.flatMap((i) => [i.t, i.d]), ...x.actions.flatMap((i) => [i.t, i.d])];
  if (all.some((v) => !v[lang]?.trim())) return null;
  const doc: FutureDoc = {
    ...d,
    lead: x.lead[lang],
    signals: d.signals.map((s, i) => ({ ...s, text: x.signals[i][lang] })),
    scenario: x.scenario.map((p) => p[lang]),
    impact: x.impact.map((i) => ({ t: i.t[lang], d: i.d[lang] })),
    actions: x.actions.map((i) => ({ t: i.t[lang], d: i.d[lang] })),
  };
  return { title: x.title[lang], summary: x.summary[lang], doc };
}

/** Approved English pieces with languages still missing (no row at all in that language). */
async function untranslated(db: Db) {
  const rows = await db.select({ locale: contentItems.locale, slug: contentItems.slug, status: contentItems.status, title: contentItems.title, summary: contentItems.summary, body: contentItems.body }).from(contentItems).where(eq(contentItems.type, "future"));
  const have = new Set(rows.map((r) => `${r.locale}|${r.slug}`));
  return rows
    .filter((r) => r.locale === FUTURE.source && r.status === "published")
    .map((r) => ({ ...r, missing: FUTURE.langs.filter((l) => Object.hasOwn(LOCALES, l) && !have.has(`${l}|${r.slug}`)) }))
    .filter((r) => r.missing.length);
}

async function translatePieces(db: Db, now: Date, translate: Translator | null, out: FutureRun) {
  for (const r of await untranslated(db)) {
    const doc = parseFutureDoc(r.body);
    if (!doc) continue;
    if (!translate || !(await agentStatus(db, "translator", now)).allowed) {
      out.waiting.push(`${r.slug} (${r.missing.join(", ")})`);
      continue;
    }
    const cache = {
      get: (lang: string, en: string) => cacheGet(db, cacheKey("translator", lang, en), now),
      put: (lang: string, en: string, text: string, model: string) => cachePut(db, cacheKey("translator", lang, en), "translator", model, text, 180, now),
    };
    try {
      const langs = r.missing.map(langOf);
      const { research } = await runAgent(db, "translator", "translate", () => translateResearch(toTexts(r.title, r.summary ?? "", doc), langs, translate, cache), { future: r.slug, langs });
      for (const locale of r.missing) {
        const piece = fromTexts(research, langOf(locale), doc);
        if (!piece) {
          out.failed.push(`${r.slug} ${locale}: a sentence changed a figure, kept for the next run`);
          continue;
        }
        const d = await createDraft(db, ACTOR, { locale, slug: r.slug, type: "future", title: piece.title.slice(0, 200), summary: piece.summary.slice(0, 500), body: JSON.stringify(piece.doc) });
        out.translated.push(`${r.slug} ${locale}${d.autoPublished ? " (published)" : " (to Javad)"}`);
      }
    } catch (err) {
      out.failed.push(`${r.slug} translation: ${err instanceof Error ? err.message.slice(0, 200) : "failed"}`);
    }
  }
}

/* ───────────── new English pieces ───────────── */

/** The research area used least recently (never used first, in FUTURE_AXES order). */
export function nextAxis(used: { axis: FutureAxis; at: Date }[]): FutureAxis {
  const last = new Map<FutureAxis, number>();
  for (const u of used) last.set(u.axis, Math.max(last.get(u.axis) ?? 0, u.at.getTime()));
  return [...FUTURE_AXES].sort((a, b) => (last.get(a) ?? -1) - (last.get(b) ?? -1))[0];
}

async function focus(db: Db) {
  const first = liveOf(await getCatalog(db))[0];
  if (!first) return null;
  const country = first.countries[0]?.country ?? "";
  return { industry: first.slug, country, name: (first.name as { en?: string }).en ?? first.slug };
}

export type FutureRun = { written: string | null; skipped: string | null; translated: string[]; waiting: string[]; failed: string[] };
export type FutureDeps = { write?: (i: FutureInput) => Promise<FuturePiece>; translate?: Translator | null; force?: boolean };

/** Daily job: translate approved pieces, then (every two weeks, nothing waiting for Javad) draft one new English piece. */
export async function futureDrafts(db: Db, now = new Date(), deps: FutureDeps = {}): Promise<FutureRun> {
  const out: FutureRun = { written: null, skipped: null, translated: [], waiting: [], failed: [] };
  await translatePieces(db, now, deps.translate !== undefined ? deps.translate : translateEnabled() ? modelTranslator : null, out);

  const en = await db.select({ slug: contentItems.slug, title: contentItems.title, status: contentItems.status, body: contentItems.body, createdAt: contentItems.createdAt, id: contentItems.id }).from(contentItems).where(and(eq(contentItems.type, "future"), eq(contentItems.locale, FUTURE.source)));
  const pending = en.filter((r) => r.status === "pending");
  const newest = Math.max(0, ...en.map((r) => r.createdAt.getTime()));
  if (pending.length && !deps.force) out.skipped = `waiting for Javad: ${pending.map((p) => p.slug).join(", ")}`;
  else if (now.getTime() - newest < FUTURE.everyDays * DAY && !deps.force) out.skipped = `last piece ${romeDay(new Date(newest))}, next after ${FUTURE.everyDays} days`;
  else {
    const write = deps.write ?? (futureWriterEnabled() ? writeFuture : null);
    if (!write) out.skipped = "no AI model with web search connected (future research is never written without sources)";
    else {
      const used = en.flatMap((r) => {
        const d = parseFutureDoc(r.body);
        return d ? [{ axis: d.axis, at: r.createdAt }] : [];
      });
      const axis = nextAxis(used);
      // Javad's rejections with his note (not the automatic "superseded" ones) teach the next piece
      const ids = en.map((r) => r.id);
      const notes = ids.length ? await db.select({ title: approvals.title, note: approvals.note }).from(approvals).where(and(inArray(approvals.subjectId, ids), eq(approvals.status, "rejected"), sql`coalesce(${approvals.decidedBy}, '') not like 'system:%'`)) : [];
      const input: FutureInput = { today: romeDay(now), brand: planEnv().brand, axis, focus: await focus(db).catch(() => null), used: en.map((r) => r.title), rejected: notes.map((n) => ({ title: n.title, note: n.note })) };
      try {
        const piece = await runAgent(db, "future-writer", "piece", () => write(input), { axis });
        const slug = `${FUTURE_PREFIX}${piece.slug}`;
        if (en.some((r) => r.slug === slug)) throw new Error(`a piece named ${piece.slug} exists already`);
        await createDraft(db, ACTOR, { locale: FUTURE.source, slug, type: "future", title: piece.title, summary: piece.summary, body: JSON.stringify(piece.doc) });
        out.written = `${slug} (${axis})`;
      } catch (err) {
        out.failed.push(`writer: ${err instanceof Error ? err.message.slice(0, 200) : "failed"}`);
      }
    }
  }
  return out;
}

/* ───────────── what the section brings (value filter) ───────────── */

/** Leads (newsletter, check-up, any hook) and check-ups whose source is a future page, in a time window. */
export async function futureResults(db: DbOrTx, from: Date, to = new Date()) {
  const [l] = await db.select({ n: sql<number>`count(distinct ${leads.email})::int`, subs: sql<number>`count(distinct ${leads.email}) filter (where ${leads.confirmedAt} is not null and 'newsletter' = any(${leads.tags}))::int` }).from(leads).where(and(gte(leads.createdAt, from), lt(leads.createdAt, to), sql`exists (select 1 from unnest(${leads.tags}) t where t like 'from:future-%')`));
  const [c] = await db.select({ n: sql<number>`count(*)::int` }).from(checkups).where(and(like(checkups.source, "future-%"), gte(checkups.createdAt, from), lt(checkups.createdAt, to)));
  return { leads: Number(l?.n ?? 0), subscribers: Number(l?.subs ?? 0), checkups: Number(c?.n ?? 0) };
}

/** Cockpit numbers for the section: pieces per language, what waits, what it brought in 30 days, what it cost this month. */
export async function futureKpi(db: Db, now = new Date()) {
  const rows = await db.select({ locale: contentItems.locale, status: contentItems.status, n: sql<number>`count(*)::int` }).from(contentItems).where(eq(contentItems.type, "future")).groupBy(contentItems.locale, contentItems.status);
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return {
    published: Object.fromEntries(Object.keys(LOCALES).map((l) => [l, rows.filter((r) => r.locale === l && r.status === "published").reduce((s, r) => s + Number(r.n), 0)])),
    pending: rows.filter((r) => r.status === "pending").reduce((s, r) => s + Number(r.n), 0),
    last30: await futureResults(db, new Date(now.getTime() - 30 * DAY), now),
    spentEurMonth: await spentEur(db, "future-writer", month),
  };
}
