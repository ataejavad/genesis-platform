import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { contentItems } from "@/db/schema";
import type { Actor } from "./actor";
import { PLANNED_SITES, siteLabel, type PlannedSite, type SiteRow } from "@/config/site-structure";
import { createDraft } from "./content";
import { type HubDoc, type HubResearch, hubDrafts, loadFacts, loadResearch, parseHubDoc } from "./hubs";

/*
 * Industry-site engine (Javad 2026-12-10): one research file per industry × country = one site on the shared template.
 *  - sync: on every deploy each research file becomes one draft per language; only changed pages go to Javad for approval.
 *  - list: the live sites (approved pages) + planned ones, for the menu, the mother site and the cross links.
 *  - starter: a planned site's empty research file, which the research step (hub-builder --research) fills with sources.
 * Daily news on each site comes from the solutions radar (radarForHub); a site never publishes without approval.
 */

export type SiteSync = { sites: number; drafts: number; unchanged: number; blocked: string[] };

/** Every research file → one draft per language through the normal approval flow (createDraft emits + audits). */
export async function syncIndustrySites(db: Db, actor: Actor, now = new Date(), research: HubResearch[] = loadResearch()): Promise<SiteSync> {
  const out: SiteSync = { sites: research.length, drafts: 0, unchanged: 0, blocked: [] };
  for (const r of research) {
    const { drafts, issues } = hubDrafts(r, loadFacts(r), now);
    if (!drafts.length) {
      out.blocked.push(`${r.industry}-${r.country}: ${issues.filter((i) => i.level === "error").map((i) => i.why).join("; ")}`);
      continue;
    }
    for (const d of drafts) {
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

/** Live industry sites (approved, in this language or English) followed by the planned ones. */
export async function listIndustrySites(db: Db, locale: string): Promise<SiteRow[]> {
  const items = await db
    .select({ locale: contentItems.locale, slug: contentItems.slug, body: contentItems.body })
    .from(contentItems)
    .where(and(eq(contentItems.type, "industry-hub"), eq(contentItems.status, "published"), inArray(contentItems.locale, [locale, "en-gb"])));
  const bySlug = new Map<string, HubDoc>();
  for (const it of [...items.filter((x) => x.locale !== locale), ...items.filter((x) => x.locale === locale)]) {
    const doc = it.body && parseHubDoc(it.body);
    if (doc) bySlug.set(it.slug, doc); // the visitor's language wins over English
  }
  const live = [...bySlug.values()].map((d) => rowOf(d, locale)).sort((a, b) => a.label.localeCompare(b.label));
  const lang = locale.slice(0, 2) as "en";
  const planned = PLANNED_SITES.filter((p) => !live.some((l) => l.industry === p.industry && l.country === p.country)).map((p) => ({
    industry: p.industry, country: p.country, label: siteLabel(p.label[lang] ?? p.label.en, p.country, locale), headline: p.headline[lang] ?? p.headline.en, live: false,
  }));
  return [...live, ...planned];
}

/** Starting point for a planned site: names and NACE only; the research step adds facts, deadlines and news with sources. */
export function starterResearch(p: PlannedSite, now = new Date()): HubResearch {
  const day = now.toISOString().slice(0, 10);
  return {
    industry: p.industry, country: p.country, nace: p.nace, researchedAt: day, researcher: "planned site (empty starter)",
    name: p.label, tagline: p.headline, site: { label: p.label, headline: p.headline },
    overview: { text: { en: "" }, sources: [] }, pains: [], deadlines: [], news: [], solutions: [],
    hook: { id: `${p.industry}-${p.country.toLowerCase()}-deadlines`, title: { en: "Which deadlines apply to you?" }, promise: { en: "Your personal list in 30 seconds." }, questions: [{ id: "trade", multi: true, label: { en: "What do you do?" }, options: [{ tag: "all", label: { en: "All of it" } }] }] },
    kpi: { name: "leadsPerMonth", target: 10, northStar: "checkups started from this site" },
  };
}
