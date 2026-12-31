import { SCENE_PROPS } from "@/config/scene-props";
import { listListings } from "./marketplace";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db";
import { contentItems, industrySites } from "@/db/schema";
import { LOCALES, type Locale } from "@/config/locales";
import { newsWord, sectionWord, tradeLangs } from "@/config/trade-copy";
import { siteIndexable } from "@/lib/platform";
import type { Actor } from "./actor";
import { createDraft } from "./content";
import { cultureCheck, packIssues, type CultureIssue } from "./trade-culture";
import { buildHubDoc, checkResearch, getHubDoc, type HubDoc, type HubResearch, loadFacts, loadResearch } from "./hubs";
import { getSwitch } from "./switches";

/*
 * Industry pages on the 3D template (Javad 2026-12-27): one shared page, fed by three layers of data and no trade or
 * country text in code.
 *   1. trade pack, one per industry (this file): segments, L0-L5 with the trade's examples, a working day where every
 *      service is told as it works in that trade, buyers and suppliers, the opening scene to use. Stored as one
 *      content item per language (type "trade-pack"), approved like any page; written in data/trades/<industry>.json
 *      or by an agent through the drafts API.
 *   2. culture and language profile per industry × country (research `voice`, hubs.ts): glossary, form of address,
 *      tone, roles, documents, trust signals, picture rules, words to avoid. trade-culture.ts checks every version
 *      against it.
 *   3. country research per industry × country (site_research → approved hub doc): problems, law, deadlines,
 *      incentives, news and numbers with sources.
 * Address per market and language: /<language>-<country>/<section word>/<industry word>, e.g. /it-it/settori/
 * carpenteria-metallica and /en-it/industries/metalworking (proxy.ts rewrites to app/(trade)). A version is "ready"
 * when the site is live, its country research is approved in that language and the culture check passes; search
 * engines only see it once Javad switches the template live (switch trade-pages:live) and a trade reader signed off.
 */

export const LIVE_SWITCH = "trade-pages:live";
export const PACK_SLUG = (industry: string) => `trade-pack/${industry}`;

const lang = z.string().regex(/^[a-z]{2}$/);
const text = z.object({ en: z.string().min(1) }).catchall(z.string());
const cc = z.string().regex(/^[A-Z]{2}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const urlWord = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const source = z.object({ name: z.string().min(1), url: z.url() });
// small drawn pictograms for the day cards (src/ui/trade/art.tsx); photos come through `media` with a licence
export const ART = ["drawing", "mail", "price", "file", "site", "machine", "map", "phone", "calendar", "people", "tools", "chart"] as const;

const shape = <T extends z.ZodType>(t: T) =>
  z.object({
    industry: urlWord,
    // the opening scene drawn in 3D (src/ui/trade/scenes.ts); a trade without its own scene gets the general one
    scene: z.string().default("general"),
    // the word the trade searches for, per language, used in the address
    slug: z.record(lang, urlWord),
    name: t,
    // the trade's own name for itself, shown next to the market (carpenteria metallica, Metallbau)
    kicker: t,
    // {country} is filled with the market's name in the page language
    seo: z.object({ title: t, description: t }),
    hero: z.object({ h1: t, lede: t, hint: t }),
    segments: z
      .array(z.object({ key: urlWord, name: t, part: t, stages: z.array(t).length(4), props: z.array(z.array(z.enum(SCENE_PROPS)).max(3)).length(4).optional(), lines: z.array(z.object({ label: t, value: t })).min(2).max(5), quoteTitle: t, quoteFoot: t }))
      .min(1)
      .max(5),
    problem: z.object({ kicker: t, title: t, cards: z.array(z.object({ title: t, detail: t, status: t, late: z.boolean().default(false) })).min(3).max(10) }),
    levels: z.object({
      kicker: t,
      board: t,
      columns: z.array(t).length(4),
      items: z
        .array(z.object({ name: t, shop: t, you: t, note: t, cards: z.array(z.array(z.object({ t, s: t.optional(), state: z.enum(["", "warn", "ok", "ai", "ok ai"]).default("") }))).length(4) }))
        .length(6),
    }),
    day: z.object({
      kicker: t,
      dayName: t,
      moments: z
        .array(
          z.object({
            time,
            title: t,
            // the general service this moment is a trade version of (master definition on the mother site)
            service: z.object({ ref: urlWord, label: t }),
            only: t.optional(),
            // a moment that only exists in one country's law (patente a crediti …); elsewhere it waits for research
            country: cc.optional(),
            scene: t,
            how: t,
            money: t,
            putIn: t,
            fee: t,
            back: t,
            sources: z.array(source).default([]),
            art: z.enum(ART).default("tools"),
          }),
        )
        .min(3)
        .max(9),
    }),
    rules: z.object({ title: t }),
    lanes: z.object({
      kicker: t,
      title: t,
      lede: t,
      buyer: t,
      supplier: t,
      // no longer shown (2026-12-31: invented listings with city names); real marketplace listings take their place
      buyers: z.array(z.object({ where: t, what: t, detail: t })).default([]),
      suppliers: z.array(z.object({ where: t, what: t, detail: t })).default([]),
      note: t,
    }),
    news: z.object({ kicker: t, title: t, takeaway: t, all: t, follow: t, followText: t }),
    check: z.object({
      kicker: t,
      title: t,
      lede: t,
      calc: z.object({
        title: t,
        requests: t,
        win: t,
        value: t,
        recover: t,
        orders: t,
        revenue: t,
        defaults: z.object({ requests: z.number().int().positive(), win: z.number().min(1).max(95), value: z.number().positive(), recover: z.number().min(1).max(50) }),
      }),
      cta: t,
      ctaNote: t,
    }),
    // "Viewing as: example shop" (Javad 2026-12-27): marked parts of the page change to fit one example business
    example: z
      .object({ any: t, label: t, info: t, hero: t, tags: z.array(z.string()).default([]), levels: z.array(t).length(6), day: z.array(t) })
      .optional(),
    media: z
      .array(z.object({ slot: z.enum(["trade.hero", "trade.problem", "trade.day"]), src: z.string().regex(/^(\/[\w./-]+|https:\/\/\S+)$/), alt: t, licence: z.string().min(2), credit: z.string().min(1), sourceUrl: z.url(), countries: z.array(cc).default([]) }))
      .default([]),
  });

export const tradePackSchema = shape(text);
export type TradePack = z.infer<typeof tradePackSchema>;
export const tradeDocSchema = shape(z.string()).extend({ kind: z.literal("trade-pack"), v: z.literal(1), lang });
export type TradeDoc = z.infer<typeof tradeDocSchema>;

/* ───────────── Languages and documents ───────────── */

type Txt = { en: string } & Record<string, string>;
const isText = (v: unknown): v is Txt => !!v && typeof v === "object" && !Array.isArray(v) && typeof (v as Txt).en === "string" && Object.values(v).every((x) => typeof x === "string");

/** Every text object in a document (research, pack). */
export function textsOf(v: unknown, out: Txt[] = []): Txt[] {
  if (isText(v)) out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => textsOf(x, out));
  else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => k !== "slug" && k !== "term" && textsOf(x, out));
  return out;
}

/** Languages a document is fully written in (every text has it). A half-translated language is not a version. */
export function nativeLangs(v: unknown): string[] {
  const all = textsOf(v);
  if (!all.length) return [];
  return Object.keys(all[0]).filter((l) => all.every((t) => typeof t[l] === "string" && t[l].trim().length > 0));
}

/** The pack in one language: null when the pack is not fully written in it, or has no address word for it. */
export function buildTradeDoc(p: TradePack, l: string): TradeDoc | null {
  if (!nativeLangs(p).includes(l) || !p.slug[l]) return null;
  const tr = (v: unknown): unknown => (isText(v) ? v[l] : Array.isArray(v) ? v.map(tr) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "slug" ? x : tr(x)])) : v);
  return tradeDocSchema.parse({ ...(tr(p) as object), kind: "trade-pack", v: 1, lang: l });
}

/** Standard site locale of a language (mother-site links, newsletter, the approval queue). */
export const siteLocaleOf = (l: string): Locale => (Object.keys(LOCALES) as Locale[]).find((x) => LOCALES[x].lang === l) ?? "en-gb";

/* ───────────── Inputs on disk and drafts ───────────── */

export function loadPackFiles(root = "data/trades"): TradePack[] {
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .filter((f) => /^[a-z0-9-]+\.json$/.test(f))
    .map((f) => tradePackSchema.parse(JSON.parse(readFileSync(path.join(root, f), "utf8"))));
}

export type PackDraft = { locale: Locale; slug: string; type: "trade-pack"; title: string; summary: string; body: string };

/** One draft per language the pack is written in and the site has a locale for. Packs with errors are not sent. */
export function tradeDrafts(p: TradePack): { drafts: PackDraft[]; issues: CultureIssue[] } {
  const issues = packIssues(p);
  if (issues.some((i) => i.level === "error")) return { drafts: [], issues };
  const langs = nativeLangs(p).filter((l) => Object.values(LOCALES).some((x) => x.lang === l));
  const drafts = langs.flatMap((l) => {
    const doc = buildTradeDoc(p, l);
    if (!doc) return [];
    const warn = issues.filter((i) => i.lang === l || !i.lang).length;
    return [{ locale: siteLocaleOf(l), slug: PACK_SLUG(p.industry), type: "trade-pack" as const, title: `${doc.name}: industry template (${l})`, summary: `Trade pack for the 3D industry page. Culture check: ${warn ? `${warn} note(s)` : "clean"}.`, body: JSON.stringify(doc, null, 1) }];
  });
  return { drafts, issues };
}

/** Pack files → drafts through the approval flow (createDraft emits + audits; unchanged packs are skipped). */
export async function importTradePacks(db: Db, actor: Actor, packs: TradePack[] = loadPackFiles()) {
  const out = { drafts: 0, unchanged: 0, blocked: [] as string[] };
  for (const p of packs) {
    const { drafts, issues } = tradeDrafts(p);
    if (!drafts.length) out.blocked.push(`${p.industry}: ${issues.filter((i) => i.level === "error").map((i) => i.why).join("; ")}`);
    for (const d of drafts) ((await createDraft(db, actor, d)).unchanged ? out.unchanged++ : out.drafts++);
  }
  return out;
}

/* ───────────── Reading: database (approved) or files (preview builds) ───────────── */

/**
 * Preview builds and local runs read the pack and research files of their own branch, because previews share the
 * production database and never write to it. Production reads only approved content.
 */
export const tradeFileMode = () => process.env.TRADE_FILES === "1" || process.env.VERCEL_ENV === "preview" || (process.env.NODE_ENV !== "production" && process.env.TRADE_FILES !== "0");

export type SiteRow = { industry: string; country: string; status: string; locales: string[] };

async function loadSites(db: Db, files: boolean): Promise<SiteRow[]> {
  try {
    return (await db.select({ industry: industrySites.industry, country: industrySites.country, status: industrySites.status, locales: industrySites.locales }).from(industrySites)).filter((s) => s.status !== "paused");
  } catch (err) {
    if (!files) throw err;
    // a preview without a database: the research files stand in for the site rows
    return loadResearch().map((r) => ({ industry: r.industry, country: r.country, status: "live", locales: nativeLangs(r).map(siteLocaleOf) }));
  }
}

async function loadPacks(db: Db, files: boolean): Promise<Map<string, Map<string, TradeDoc>>> {
  const out = new Map<string, Map<string, TradeDoc>>();
  const put = (d: TradeDoc) => out.set(d.industry, (out.get(d.industry) ?? new Map()).set(d.lang, d));
  if (files) {
    for (const p of loadPackFiles()) for (const l of nativeLangs(p)) { const d = buildTradeDoc(p, l); if (d) put(d); }
    return out;
  }
  const rows = await db.select({ body: contentItems.body }).from(contentItems).where(and(eq(contentItems.type, "trade-pack"), eq(contentItems.status, "published")));
  for (const r of rows) {
    try {
      const d = tradeDocSchema.safeParse(JSON.parse(r.body));
      if (d.success) put(d.data);
    } catch {}
  }
  return out;
}

/** Country research in one language: the approved hub page, or (files) the research file built the same way. */
async function countryDoc(db: Db, industry: string, country: string, l: string, files: boolean, now: Date): Promise<HubDoc | null> {
  const locale = siteLocaleOf(l);
  if (LOCALES[locale].lang !== l) return null;
  if (files) {
    const r = loadResearch().find((x) => x.industry === industry && x.country === country);
    if (!r || r.researcher.startsWith("new site") || !nativeLangs(researchTexts(r)).includes(l)) return null;
    const checked = checkResearch(r, now);
    if (checked.issues.some((i) => i.level === "error")) return null;
    return buildHubDoc(checked.research, loadFacts(r), locale);
  }
  const got = await getHubDoc(db, locale, industry, country).catch(() => null);
  return got && got.locale === locale ? got.doc : null;
}

// languages a research file is written in: its reader-facing texts (the culture profile keeps every language anyway)
const researchTexts = (r: HubResearch) => ({ name: r.name, tagline: r.tagline, overview: r.overview.text, pains: r.pains.map((p) => p.text), deadlines: r.deadlines.map((d) => [d.title, d.what, d.offer]), news: r.news.map((n) => [n.title, n.takeaway]) });

/* ───────────── Addresses and versions ───────────── */

export function parseMarket(market: string): { lang: string; country: string } | null {
  const m = /^([a-z]{2})-([a-z]{2})$/.exec(market);
  return m && tradeLangs().includes(m[1]) ? { lang: m[1], country: m[2].toUpperCase() } : null;
}

export const tradePath = (l: string, country: string, slug: string, news = false) => `/${l}-${country.toLowerCase()}/${sectionWord(l)}/${slug}${news ? `/${newsWord(l)}` : ""}`;

export type TradeVersion = {
  industry: string;
  country: string;
  lang: string;
  path: string;
  newsPath: string;
  /** content complete: trade pack + approved country research in this language + culture check clean */
  ready: boolean;
  /** search engines may see it: ready, switched live, read by someone from the trade, site indexable */
  indexable: boolean;
  issues: CultureIssue[];
};

export type TradePage = {
  lang: string;
  country: string;
  industry: string;
  pack: TradeDoc;
  doc: HubDoc | null;
  version: TradeVersion;
  versions: TradeVersion[];
  /** what this address shows: the industry page or its news page */
  view: "page" | "news";
  live: boolean;
  preview: boolean;
  /** real marketplace listings of this industry in this country (opt-in companies): what they need and offer */
  market: { buyers: MarketLine[]; suppliers: MarketLine[] };
};
export type MarketLine = { who: string; what: string; url: string };

type Ctx = { files?: boolean; now?: Date };

async function versionsOf(db: Db, industry: string, packs: Map<string, TradeDoc>, sites: SiteRow[], live: boolean, files: boolean, now: Date) {
  const out: (TradeVersion & { doc: HubDoc | null })[] = [];
  for (const s of sites.filter((x) => x.industry === industry)) {
    const langs = [...new Set(s.locales.map((l) => LOCALES[l as Locale]?.lang ?? l.slice(0, 2)))].filter((l) => packs.has(l));
    for (const l of langs) {
      const pack = packs.get(l)!;
      const doc = await countryDoc(db, industry, s.country, l, files, now);
      const issues = cultureCheck(pack, doc, s.country);
      // like the hub pages: a site exists once its country research is approved (paused rows are already left out)
      const ready = !!doc && !issues.some((i) => i.level === "error");
      const reviewed = !!doc?.voice?.reviewed?.[l];
      out.push({ industry, country: s.country, lang: l, path: tradePath(l, s.country, pack.slug[l]), newsPath: tradePath(l, s.country, pack.slug[l], true), ready, indexable: ready && live && reviewed && !files && siteIndexable(), issues, doc });
    }
  }
  return out;
}

/** The page behind /<lang>-<cc>/<section>/<slug>[/<news>], a redirect to the right word, or null (404). */
export async function getTradePage(db: Db, market: string, slug: string, rest: string[] = [], ctx: Ctx = {}): Promise<TradePage | { redirect: string } | null> {
  const files = ctx.files ?? tradeFileMode();
  const now = ctx.now ?? new Date();
  const m = parseMarket(market);
  if (!m || rest.length > 1 || (rest[0] && rest[0] !== newsWord(m.lang))) return null;
  const packs = await loadPacks(db, files);
  // the industry whose word in this language is the slug; a word from another language forwards to the right one
  let industry = [...packs.values()].find((p) => p.get(m.lang)?.slug[m.lang] === slug)?.get(m.lang)?.industry;
  if (!industry) {
    const other = [...packs.values()].find((p) => [...p.values()].some((d) => Object.values(d.slug).includes(slug)))?.get(m.lang);
    return other ? { redirect: tradePath(m.lang, m.country, other.slug[m.lang], !!rest[0]) } : null;
  }
  const sites = await loadSites(db, files);
  if (!sites.some((s) => s.industry === industry && s.country === m.country)) return null;
  const live = !files && (await getSwitch(db, LIVE_SWITCH).catch(() => null))?.enabled === true;
  const all = await versionsOf(db, industry, packs.get(industry)!, sites, live, files, now);
  const mine = all.find((v) => v.country === m.country && v.lang === m.lang);
  if (!mine) return null;
  const versions = all.map(({ doc: _doc, ...v }) => v);
  const { doc, ...version } = mine;
  // only real listings (opt-in, approved): no invented buyers or suppliers on an industry page
  const listings = await listListings(db, { locale: siteLocaleOf(m.lang), industry, country: m.country }).catch(() => []);
  const board = {
    buyers: listings.flatMap((l) => l.needs.slice(0, 2).map((what) => ({ who: l.name, what, url: l.url }))).slice(0, 8),
    suppliers: listings.flatMap((l) => l.offers.slice(0, 2).map((what) => ({ who: l.name, what, url: l.url }))).slice(0, 8),
  };
  return { lang: m.lang, country: m.country, industry, pack: packs.get(industry)!.get(m.lang)!, doc, version, versions, view: rest[0] ? "news" : "page", live, preview: files, market: board };
}

/** hreflang set: every indexable version of the industry, the same on each of them (one-way links are ignored). */
export function hreflangs(versions: TradeVersion[], base: string, news = false) {
  const ok = versions.filter((v) => v.indexable);
  if (!ok.length) return null;
  const href = (v: TradeVersion) => `${base}${news ? v.newsPath : v.path}`;
  const languages: Record<string, string> = Object.fromEntries(ok.map((v) => [`${v.lang}-${v.country}`, href(v)]));
  // x-default: the English version (later a trade page where the visitor picks a country)
  const def = ok.find((v) => v.lang === "en") ?? ok[0];
  languages["x-default"] = href(def);
  return languages;
}

/** Every indexable version of every industry, for the sitemap (with its language cluster). */
export async function sitemapTradeVersions(db: Db, now = new Date()) {
  if (tradeFileMode() || (await getSwitch(db, LIVE_SWITCH).catch(() => null))?.enabled !== true) return [];
  const packs = await loadPacks(db, false);
  const sites = await loadSites(db, false);
  const out: TradeVersion[] = [];
  for (const [industry, p] of packs) out.push(...(await versionsOf(db, industry, p, sites, true, false, now)).map(({ doc: _d, ...v }) => v));
  return out.filter((v) => v.indexable);
}

/** The new address of an old /<locale>/hub/<industry>/<cc> page once the template is live and that version is indexable. */
export async function tradeRedirectFor(db: Db, locale: string, industry: string, country: string) {
  if (tradeFileMode() || (await getSwitch(db, LIVE_SWITCH).catch(() => null))?.enabled !== true) return null;
  const l = LOCALES[locale as Locale]?.lang;
  if (!l) return null;
  const packs = (await loadPacks(db, false)).get(industry);
  if (!packs) return null;
  const sites = await loadSites(db, false);
  const all = await versionsOf(db, industry, packs, sites, true, false, new Date());
  const v = all.find((x) => x.country === country && x.lang === l && x.indexable) ?? all.find((x) => x.country === country && x.lang === "en" && x.indexable);
  return v?.path ?? null;
}

/** Cockpit: every version of every industry with its state and culture notes. */
export async function tradeStatus(db: Db, now = new Date()) {
  const files = tradeFileMode();
  const packs = await loadPacks(db, files);
  const sites = await loadSites(db, files);
  const live = !files && (await getSwitch(db, LIVE_SWITCH).catch(() => null))?.enabled === true;
  const out: TradeVersion[] = [];
  for (const [industry, p] of packs) out.push(...(await versionsOf(db, industry, p, sites, live, files, now)).map(({ doc: _d, ...v }) => v));
  const missing = [...new Set(sites.map((s) => s.industry))].filter((i) => !packs.has(i));
  return { live, files, versions: out, withoutPack: missing };
}
