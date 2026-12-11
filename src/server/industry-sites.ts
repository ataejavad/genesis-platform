import { createHash } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { contentItems, industrySites, siteResearch } from "@/db/schema";
import { siteLabel, type SiteRow } from "@/config/site-structure";
import { type Actor, actorRef } from "./actor";
import { getCatalog, type SiteRecord } from "./catalog";
import { createDraft } from "./content";
import { audit, emit } from "./events";
import { type HubDoc, type HubResearch, hubDrafts, loadFacts, loadResearch, parseHubDoc, researchSchema, setResearchSnapshot } from "./hubs";

/*
 * Industry-site engine (Javad 2026-12-10/11): ONE template, copied per industry × country. A site is a row in
 * industry_sites (added in Cockpit › Markets & hubs); its research is a versioned row in site_research; every research
 * version becomes one draft per language through the normal approval flow (risk tiers decide who approves).
 *  - importResearchFiles: hand-written files under data/hubs/research are imported as research versions on deploy.
 *  - syncIndustrySites: newest research of every active site → drafts (unchanged pages are skipped).
 *  - listIndustrySites: live sites (approved pages) + planned ones from the table, for the menu and cross links.
 *  - starterResearch: an empty research file for a new site, which the hub factory (hub-factory.ts) fills.
 * No industry, country or hub text is written in code: tests/no-hardcoded-catalogue.test.ts enforces it.
 */

export type SiteSync = { sites: number; drafts: number; unchanged: number; blocked: string[] };

const hashOf = (r: unknown) => createHash("sha256").update(JSON.stringify(r)).digest("hex").slice(0, 16);

/* ───────────── Research versions in the database ───────────── */

/** Newest research version of every site (or of one site). */
export async function latestResearch(db: DbOrTx, only?: { industry: string; country: string }): Promise<{ research: HubResearch; version: number; source: string }[]> {
  const rows = await db
    .select()
    .from(siteResearch)
    .where(only ? and(eq(siteResearch.industry, only.industry), eq(siteResearch.country, only.country)) : undefined)
    .orderBy(desc(siteResearch.version));
  const seen = new Set<string>();
  const out: { research: HubResearch; version: number; source: string }[] = [];
  for (const r of rows) {
    const k = `${r.industry}-${r.country}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const parsed = researchSchema.safeParse(r.body);
    if (parsed.success) out.push({ research: parsed.data, version: r.version, source: r.source });
  }
  return out;
}

/** Stores a research version when it differs from the newest one. Returns the version, or null when unchanged. */
export async function saveResearch(db: DbOrTx, actor: Actor, research: HubResearch, source: "file" | "agent" | "translate" | "cockpit") {
  const r = researchSchema.parse(research);
  const [last] = await db.select().from(siteResearch).where(and(eq(siteResearch.industry, r.industry), eq(siteResearch.country, r.country))).orderBy(desc(siteResearch.version)).limit(1);
  if (last && hashOf(last.body) === hashOf(r)) return null;
  const version = (last?.version ?? 0) + 1;
  await db.insert(siteResearch).values({ industry: r.industry, country: r.country, version, researchedAt: r.researchedAt, source, body: r as unknown as Record<string, unknown>, by: actorRef(actor) });
  await emit(db, actor, "site.researched", { type: "industry_site", id: `${r.industry}-${r.country}` }, { industry: r.industry, country: r.country, version, source, researchedAt: r.researchedAt });
  await audit(db, actor, "site.researched", { type: "industry_site", id: `${r.industry}-${r.country}` }, last ? { version: last.version } : null, { version, source });
  return version;
}

/**
 * Hand-written research files become research versions (on deploy). A file only wins when it is newer than what the
 * database has, so research written by the agent is never overwritten by an older file.
 */
export async function importResearchFiles(db: Db, actor: Actor, files: HubResearch[] = loadResearch()) {
  let imported = 0;
  const have = new Map((await latestResearch(db)).map((x) => [`${x.research.industry}-${x.research.country}`, x.research]));
  for (const f of files) {
    const cur = have.get(`${f.industry}-${f.country}`);
    if (cur && cur.researchedAt >= f.researchedAt) continue;
    if (await db.transaction((tx) => saveResearch(tx, actor, f, "file"))) imported++;
  }
  if (imported) await warmResearch(db);
  return imported;
}

/** Refreshes the research snapshot that sync code reads (allResearch in hubs.ts). Empty table → files stay in use. */
export async function warmResearch(db: DbOrTx) {
  const list = (await latestResearch(db)).map((x) => x.research);
  setResearchSnapshot(list.length ? list : null);
  return list.length;
}

/* ───────────── Pages ───────────── */

/** Newest research of every active site → one draft per language through the approval flow (createDraft emits + audits). */
export async function syncIndustrySites(db: Db, actor: Actor, now = new Date(), research?: HubResearch[]): Promise<SiteSync> {
  const sites = await db.select().from(industrySites);
  const active = (r: HubResearch) => {
    const s = sites.find((x) => x.industry === r.industry && x.country === r.country);
    return !s || s.status !== "paused";
  };
  // an empty starter waits for its first research: no page goes to Javad before there is something to read
  const list = (research ?? (await latestResearch(db)).map((x) => x.research)).filter((r) => active(r) && !r.researcher.startsWith(STARTER));
  const out: SiteSync = { sites: list.length, drafts: 0, unchanged: 0, blocked: [] };
  for (const r of list) {
    const site = sites.find((x) => x.industry === r.industry && x.country === r.country);
    const { drafts, issues } = hubDrafts(r, loadFacts(r), now);
    if (!drafts.length) {
      out.blocked.push(`${r.industry}-${r.country}: ${issues.filter((i) => i.level === "error").map((i) => i.why).join("; ")}`);
      continue;
    }
    for (const d of drafts.filter((x) => !site || site.locales.includes(x.locale))) {
      const res = await createDraft(db, actor, d);
      if (res.unchanged) out.unchanged++;
      else out.drafts++;
    }
  }
  return out;
}

const rowOf = (doc: HubDoc, locale: string): SiteRow => ({
  industry: doc.industry,
  country: doc.country,
  // older approved pages have no site block yet: the hub name stands in until the new version is approved
  label: siteLabel(doc.site?.label ?? doc.name.split(":")[0], doc.country, locale),
  headline: doc.site?.headline ?? doc.tagline,
  live: true,
});

const textIn = (l: Record<string, string>, locale: string) => l[locale.slice(0, 2)] ?? l.en ?? Object.values(l)[0] ?? "";

/** Live industry sites (approved, in this language or English) followed by the planned ones from the catalogue. */
export async function listIndustrySites(db: Db, locale: string): Promise<SiteRow[]> {
  const items = await db
    .select({ locale: contentItems.locale, slug: contentItems.slug, body: contentItems.body })
    .from(contentItems)
    .where(and(eq(contentItems.type, "industry-hub"), eq(contentItems.status, "published"), inArray(contentItems.locale, [locale, "en-gb"])));
  const { sites } = await getCatalog(db);
  const paused = new Set(sites.filter((s) => s.status === "paused").map((s) => `${s.industry}-${s.country}`));
  const bySlug = new Map<string, HubDoc>();
  for (const it of [...items.filter((x) => x.locale !== locale), ...items.filter((x) => x.locale === locale)]) {
    const doc = it.body && parseHubDoc(it.body);
    if (doc && !paused.has(`${doc.industry}-${doc.country}`)) bySlug.set(it.slug, doc); // the visitor's language wins over English
  }
  const painsOf = (industry: string, country: string) => {
    const f = sites.find((x) => x.industry === industry && x.country === country)?.facts as { pains?: Record<string, string>[] } | null | undefined;
    return (f?.pains ?? []).map((p) => textIn(p, locale)).filter(Boolean);
  };
  const live = [...bySlug.values()].map((d) => ({ ...rowOf(d, locale), pains: painsOf(d.industry, d.country) })).sort((a, b) => a.label.localeCompare(b.label));
  const planned = sites
    .filter((p) => p.status !== "paused" && !live.some((l) => l.industry === p.industry && l.country === p.country))
    .map((p) => ({ industry: p.industry, country: p.country, label: siteLabel(textIn(p.label, locale), p.country, locale), headline: textIn(p.headline, locale), live: false, pains: painsOf(p.industry, p.country) }));
  return [...live, ...planned];
}

const STARTER = "new site (empty starter)";

/** Starting point for a new site: names and NACE only; the hub factory adds facts, deadlines and news with sources. */
export function starterResearch(p: Pick<SiteRecord, "industry" | "country" | "label" | "headline">, nace: string[], now = new Date()): HubResearch {
  const day = now.toISOString().slice(0, 10);
  const label = { ...p.label, en: p.label.en ?? p.industry };
  const headline = { ...p.headline, en: p.headline.en ?? "" };
  return {
    industry: p.industry, country: p.country, nace, researchedAt: day, researcher: STARTER,
    name: label, tagline: headline, site: { label, headline },
    overview: { text: { en: "Research in progress." }, sources: [] }, pains: [], deadlines: [], news: [], solutions: [],
    hook: { id: `${p.industry}-${p.country.toLowerCase()}-deadlines`, title: { en: "Which deadlines apply to you?" }, promise: { en: "Your personal list in 30 seconds." }, questions: [{ id: "trade", multi: true, label: { en: "What do you do?" }, options: [{ tag: "all", label: { en: "All of it" } }] }] },
    kpi: { name: "leadsPerMonth", target: 10, northStar: "checkups started from this site" },
  };
}

