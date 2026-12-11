import { readFileSync } from "node:fs";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db, DbOrTx } from "@/db";
import { industryRegistry, industrySites, taxonomyNodes } from "@/db/schema";
import { type Catalog, type CountryFacts, EMPTY_CATALOG, flagOf, type Industry, type IndustryStatus, naceKey, type Sector, type SiteStatus } from "@/lib/catalog";
import { LOCALES } from "@/config/locales";
import type { L } from "@/mock/site";
import { type Actor, actorRef } from "./actor";
import { audit, emit } from "./events";
import { warmResearch } from "./industry-sites";

/*
 * Industry catalogue (Javad 2026-12-11, "industries must be data, not code"). Three tables:
 *  - taxonomy_nodes: NACE Rev. 2.1 (full tree, en/it/de + section names in fa) and APQC level 1, imported on deploy.
 *  - industries: one row per industry we know (group of NACE classes, name, icon, chat keywords, status).
 *  - industry_sites: one row per industry × country site on the one brand template (status, label, headline, preview facts,
 *    languages, research rhythm). The hub factory (hub-factory.ts) researches, translates and drafts the pages.
 * Every write emits an event and an audit row in the same transaction. Reads are cached for a minute per process.
 */

const HUB_LOCALES = Object.keys(LOCALES);

/* ───────────── Taxonomy import ───────────── */

const nodeFile = z.object({
  scheme: z.enum(["nace", "apqc"]),
  version: z.string(),
  source: z.string(),
  nodes: z.array(z.object({ code: z.string(), parent: z.string().nullable(), level: z.number().int(), name: z.object({ en: z.string() }).catchall(z.string()) })),
});
export const TAXONOMY_FILES = ["data/taxonomy/nace-rev2.1.json", "data/taxonomy/apqc-pcf-l1.json"];

/** Loads the taxonomy files into taxonomy_nodes when their version or size changed (runs on every deploy, cheap otherwise). */
export async function importTaxonomy(db: Db, files = TAXONOMY_FILES) {
  const out: { scheme: string; version: string; nodes: number; imported: boolean }[] = [];
  for (const f of files) {
    const t = nodeFile.parse(JSON.parse(readFileSync(f, "utf8")));
    const [have] = await db
      .select({ n: sql<number>`count(*)::int`, v: sql<string | null>`max(${taxonomyNodes.version})` })
      .from(taxonomyNodes)
      .where(eq(taxonomyNodes.scheme, t.scheme));
    const fresh = have.n === t.nodes.length && have.v === t.version;
    if (!fresh) {
      await db.transaction(async (tx) => {
        for (let i = 0; i < t.nodes.length; i += 200) {
          const chunk = t.nodes.slice(i, i + 200).map((n) => ({ scheme: t.scheme, code: n.code, parent: n.parent, level: n.level, name: n.name, version: t.version }));
          await tx
            .insert(taxonomyNodes)
            .values(chunk)
            .onConflictDoUpdate({ target: [taxonomyNodes.scheme, taxonomyNodes.code], set: { parent: sql`excluded.parent`, level: sql`excluded.level`, name: sql`excluded.name`, version: sql`excluded.version`, updatedAt: new Date() } });
        }
      });
      invalidateCatalog();
    }
    out.push({ scheme: t.scheme, version: t.version, nodes: t.nodes.length, imported: !fresh });
  }
  return out;
}

export async function taxonomyName(db: DbOrTx, scheme: "nace" | "apqc", code: string) {
  const [n] = await db.select({ name: taxonomyNodes.name }).from(taxonomyNodes).where(and(eq(taxonomyNodes.scheme, scheme), eq(taxonomyNodes.code, scheme === "nace" ? naceKey(code) : code)));
  return n?.name ?? null;
}

/* ───────────── Reading the catalogue ───────────── */

export type SiteRecord = typeof industrySites.$inferSelect;
export type IndustryRecord = typeof industryRegistry.$inferSelect;

const asL = (r: Record<string, string> | null | undefined, fallback = ""): L => ({ fa: r?.fa ?? r?.en ?? fallback, en: r?.en ?? fallback, ...(r?.it ? { it: r.it } : {}), ...(r?.de ? { de: r.de } : {}) });

// Preview facts when a site has none yet (a new country added from the cockpit): its headline, no numbers.
function factsOf(s: SiteRecord): CountryFacts {
  const f = (s.facts ?? {}) as Partial<CountryFacts>;
  return {
    country: s.country,
    flag: flagOf(s.country),
    overview: f.overview ?? asL(s.headline),
    stats: f.stats ?? { companies: 0, employees: "—", marketSize: "—", aiAdoption: "—" },
    pains: f.pains ?? [],
    law: f.law ?? { en: "", fa: "" },
    sources: f.sources ?? { stats: "", law: "", updated: "", lawUpdated: "" },
  };
}

export function toIndustry(i: IndustryRecord, sites: SiteRecord[]): Industry {
  return {
    slug: i.slug,
    icon: i.icon,
    nace: i.nace.join(" / "),
    naceCodes: i.nace,
    apqc: i.apqc,
    status: i.status as IndustryStatus,
    live: i.status === "live",
    name: asL(i.name, i.slug),
    keywords: i.keywords.all ?? Object.values(i.keywords).join("|"),
    countries: sites.filter((s) => s.industry === i.slug && s.status !== "paused").map(factsOf),
  };
}

async function loadCatalog(db: Db): Promise<Catalog & { sites: SiteRecord[] }> {
  const [inds, sites, nace] = await Promise.all([
    db.select().from(industryRegistry).orderBy(asc(industryRegistry.sort), asc(industryRegistry.slug)),
    db.select().from(industrySites).orderBy(asc(industrySites.industry), asc(industrySites.createdAt), asc(industrySites.country)),
    db.select({ code: taxonomyNodes.code, parent: taxonomyNodes.parent, level: taxonomyNodes.level, name: taxonomyNodes.name }).from(taxonomyNodes).where(eq(taxonomyNodes.scheme, "nace")).orderBy(asc(taxonomyNodes.code)),
  ]);
  const industries = inds.filter((i) => i.status !== "paused").map((i) => toIndustry(i, sites));
  // class "43.21" → the industry that covers it (first one wins)
  const byClass = new Map<string, string>();
  for (const i of industries) for (const c of i.naceCodes) if (!byClass.has(naceKey(c))) byClass.set(naceKey(c), i.slug);
  const parentOf = new Map(nace.map((n) => [n.code, n.parent]));
  const sectionOf = (code: string): string | null => {
    let c: string | null | undefined = code;
    for (let k = 0; k < 5 && c; k++) {
      if (/^[A-Z]$/.test(c)) return c;
      c = parentOf.get(c);
    }
    return null;
  };
  const sectors: Sector[] = nace
    .filter((n) => n.level === 1)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((sec) => ({
      code: sec.code,
      name: asL(sec.name),
      subs: nace
        .filter((n) => n.level === 4 && sectionOf(n.code) === sec.code)
        .map((n) => ({ nace: `${sec.code}${n.code}`, name: asL(n.name), industry: byClass.get(n.code) })),
    }));
  return { industries, sectors, sites };
}

const TTL_MS = 60_000;
const cache = globalThis as unknown as { catalog?: { at: number; value: Catalog & { sites: SiteRecord[] } } };

export function invalidateCatalog() {
  cache.catalog = undefined;
}

/**
 * The catalogue for pages and agents, cached for a minute per process. Without a database (build, tests without
 * catalogue rows) it is empty and pages show their generic text; a failure is never cached.
 */
export async function getCatalog(db?: Db): Promise<Catalog & { sites: SiteRecord[] }> {
  if (cache.catalog && Date.now() - cache.catalog.at < TTL_MS) return cache.catalog.value;
  try {
    const { getDb } = await import("@/db");
    const d = db ?? getDb();
    const [value] = await Promise.all([loadCatalog(d), warmResearch(d)]);
    cache.catalog = { at: Date.now(), value };
    return value;
  } catch {
    return { ...EMPTY_CATALOG, sites: [] };
  }
}

/** Only the parts client components need (no preview facts of other countries are hidden: all of it is public). */
export const publicCatalog = (c: Catalog): Catalog => ({ industries: c.industries, sectors: [] });

/* ───────────── Writing (cockpit) ───────────── */

const text = z.object({ en: z.string().trim().min(1).max(120) }).catchall(z.string().trim().max(160));
const naceCode = z.string().trim().regex(/^[A-Z]\d{2}(\.\d{1,2})?$/, "NACE code with its section letter, e.g. F43.21");

export const industryInput = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase words with -").max(40),
  icon: z.string().trim().min(1).max(8).default("🏭"),
  nace: z.array(naceCode).min(1).max(12),
  apqc: z.array(z.string().regex(/^\d{1,2}\.0$/)).max(13).default([]),
  name: text,
  keywords: z.string().trim().max(400).default(""),
  status: z.enum(["idea", "planned", "live", "paused"]).default("idea"),
  sort: z.number().int().min(0).max(10_000).default(100),
});

export async function saveIndustry(db: Db, actor: Actor, raw: unknown) {
  const v = industryInput.parse(raw);
  if (v.keywords) new RegExp(v.keywords, "i"); // throws on a broken pattern before it reaches the chat
  // every NACE code must exist in the standard (catches typos like F43.29, a Rev. 2 code that 2.1 dropped)
  const known = await db.select({ code: taxonomyNodes.code }).from(taxonomyNodes).where(eq(taxonomyNodes.scheme, "nace"));
  if (known.length) {
    const set = new Set(known.map((k) => k.code));
    const bad = v.nace.filter((c) => !set.has(naceKey(c)));
    if (bad.length) throw new Error(`not in NACE Rev. 2.1: ${bad.join(", ")}`);
  }
  const res = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(industryRegistry).where(eq(industryRegistry.slug, v.slug));
    const values = { slug: v.slug, icon: v.icon, nace: v.nace, apqc: v.apqc, name: v.name, keywords: (v.keywords ? { all: v.keywords } : {}) as Record<string, string>, status: v.status, sort: v.sort };
    const [row] = await tx
      .insert(industryRegistry)
      .values({ ...values, createdBy: actorRef(actor) })
      .onConflictDoUpdate({ target: industryRegistry.slug, set: { ...values, updatedAt: new Date() } })
      .returning();
    await emit(tx, actor, "industry.saved", { type: "industry", id: v.slug }, { slug: v.slug, status: v.status, nace: v.nace, created: !before });
    await audit(tx, actor, before ? "industry.updated" : "industry.created", { type: "industry", id: v.slug }, before ?? null, row);
    return row;
  });
  invalidateCatalog();
  return res;
}

export const siteInput = z.object({
  industry: z.string(),
  country: z.string().trim().length(2).transform((c) => c.toUpperCase()),
  status: z.enum(["planned", "researching", "review", "live", "paused"]).default("planned"),
  label: text,
  headline: z.object({ en: z.string().trim().min(1).max(200) }).catchall(z.string().trim().max(200)),
  locales: z.array(z.enum(HUB_LOCALES as [string, ...string[]])).min(1).default([...HUB_LOCALES]),
  researchEveryDays: z.number().int().min(1).max(365).default(30),
});

export async function saveSite(db: Db, actor: Actor, raw: unknown) {
  const v = siteInput.parse(raw);
  const res = await db.transaction(async (tx) => {
    const [ind] = await tx.select({ slug: industryRegistry.slug, status: industryRegistry.status }).from(industryRegistry).where(eq(industryRegistry.slug, v.industry));
    if (!ind) throw new Error(`unknown industry ${v.industry}`);
    const [before] = await tx.select().from(industrySites).where(and(eq(industrySites.industry, v.industry), eq(industrySites.country, v.country)));
    const values = { status: v.status, label: v.label, headline: v.headline, locales: v.locales, researchEveryDays: v.researchEveryDays };
    const [row] = await tx
      .insert(industrySites)
      .values({ industry: v.industry, country: v.country, ...values, createdBy: actorRef(actor) })
      .onConflictDoUpdate({ target: [industrySites.industry, industrySites.country], set: { ...values, updatedAt: new Date() } })
      .returning();
    // a planned site of an industry that was only an idea makes the industry planned too
    if (ind.status === "idea" && v.status !== "paused") await tx.update(industryRegistry).set({ status: "planned" }).where(eq(industryRegistry.slug, v.industry));
    await emit(tx, actor, "industry_site.saved", { type: "industry_site", id: `${v.industry}-${v.country}` }, { industry: v.industry, country: v.country, status: v.status, created: !before });
    await audit(tx, actor, before ? "industry_site.updated" : "industry_site.created", { type: "industry_site", id: `${v.industry}-${v.country}` }, before ?? null, row);
    return row;
  });
  invalidateCatalog();
  return res;
}

export async function setSiteStatus(db: DbOrTx, actor: Actor, industry: string, country: string, status: SiteStatus, extra: Partial<Pick<SiteRecord, "lastError" | "lastResearchAt" | "nextResearchAt">> = {}) {
  const [before] = await db.select({ status: industrySites.status }).from(industrySites).where(and(eq(industrySites.industry, industry), eq(industrySites.country, country)));
  if (!before) return;
  await db.update(industrySites).set({ status, ...extra, updatedAt: new Date() }).where(and(eq(industrySites.industry, industry), eq(industrySites.country, country)));
  if (before.status !== status) {
    await emit(db, actor, "industry_site.saved", { type: "industry_site", id: `${industry}-${country}` }, { industry, country, status, from: before.status });
    await audit(db, actor, "industry_site.status", { type: "industry_site", id: `${industry}-${country}` }, { status: before.status }, { status });
  }
  invalidateCatalog();
}

export async function listSites(db: DbOrTx) {
  return db.select().from(industrySites).orderBy(asc(industrySites.industry), asc(industrySites.country));
}

export async function listIndustriesRaw(db: DbOrTx) {
  return db.select().from(industryRegistry).orderBy(asc(industryRegistry.sort), asc(industryRegistry.slug));
}

/* ───────────── Free text → NACE (sign-up, chat) ───────────── */

export type Classified = { nace: string; name: L; industry?: string } | null;

/**
 * What a visitor wrote about their company → one NACE Rev. 2.1 class. First our industries' chat words (a trade we
 * serve wins), then the class names of the standard in the visitor's language and English (most matching words).
 * No AI call: free, instant, and the same answer every time. "?" goes to the team (and is logged as demand).
 */
export async function classifyText(db: Db, text: string, lang = "en"): Promise<Classified> {
  const c = await getCatalog(db);
  const t = text.trim().toLowerCase();
  if (t.length < 3) return null;
  const sub = (code: string) => c.sectors.flatMap((s) => s.subs).find((x) => x.nace === code);
  for (const i of c.industries) {
    if (!i.keywords) continue;
    let re: RegExp;
    try {
      re = new RegExp(i.keywords, "i");
    } catch {
      continue;
    }
    if (re.test(t)) {
      const code = i.naceCodes.find((n) => sub(n)) ?? i.naceCodes[0];
      const s = sub(code);
      return { nace: code, name: s?.name ?? i.name, industry: i.slug };
    }
  }
  const words = [...new Set(t.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4))].map((w) => w.slice(0, Math.max(4, w.length - 2)));
  if (!words.length) return null;
  let best: { score: number; s: Sector["subs"][number] } | null = null;
  for (const sec of c.sectors) {
    for (const s of sec.subs) {
      const hay = `${s.name.en} ${(s.name as Record<string, string | undefined>)[lang] ?? ""}`.toLowerCase();
      const score = words.filter((w) => hay.includes(w)).length;
      if (score && (!best || score > best.score)) best = { score, s };
    }
  }
  return best ? { nace: best.s.nace, name: best.s.name, industry: best.s.industry } : null;
}
