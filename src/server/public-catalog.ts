import type { Db } from "@/db";
import { LOCALES } from "@/config/locales";
import { BRAND } from "@/mock/data";
import { pick } from "@/mock/site";
import { getCatalog } from "./catalog";
import { notFound } from "./errors";
import { findPackages } from "./offerings";
import { listPackages, listProtocols } from "./projects";

/*
 * What outside AI assistants and buyer agents may read about us (read-only, public data only): offerings with price and
 * guaranteed acceptance criteria, live industries and their industry × country hubs. Shared by GET /api/v1/catalog,
 * llms.txt and the MCP server (src/server/mcp.ts) so all three always say the same.
 */

const base = () => process.env.APP_URL ?? "";
const localeFor = (locale?: string) => (locale && locale in LOCALES ? locale : "en-gb");

export async function publicOfferings(db: Db) {
  const [packages, protocols, cards] = await Promise.all([listPackages(db), listProtocols(db), findPackages(db, base(), BRAND)]);
  const criteria = (code: string) => protocols.find((p) => p.protocol.code === code)?.approved?.criteria.filter((c) => c.mandatory).map((c) => c.text) ?? [];
  return {
    provider: BRAND,
    currency: "EUR",
    offerings: packages.map((p) => ({
      id: p.slug,
      name: p.titles,
      setupEur: p.setupEur,
      monthlyEur: p.monthlyEur,
      milestones: p.milestones,
      guaranteed: p.tasks.flatMap((t) => criteria(t.protocol)),
      order: { method: "POST", url: `${base()}/api/v1/orders`, body: { packageSlug: p.slug, company: "…", email: "…", country: "IT", termsAccepted: true } },
    })),
    // packages from our partners, sold and guaranteed by us (white-label, after our check): agent-readable package cards
    packages: cards,
  };
}

/** Live industries, each with the countries it has a hub in. */
export async function publicIndustries(db: Db, opts: { country?: string; locale?: string } = {}) {
  const locale = localeFor(opts.locale);
  const cat = await getCatalog(db);
  const cc = opts.country?.toUpperCase();
  return cat.industries
    .filter((i) => i.live)
    .map((i) => {
      const sites = cat.sites.filter((s) => s.industry === i.slug && s.status === "live" && (!cc || s.country === cc));
      return { id: i.slug, name: pick(i.name, locale), nace: i.naceCodes, apqc: i.apqc, hubs: sites.map((s) => ({ country: s.country, url: `${base()}/${locale}/hub/${i.slug}/${s.country.toLowerCase()}`, languages: s.locales })) };
    })
    .filter((i) => !cc || i.hubs.length > 0);
}

/** One industry × country hub: headline, overview, pains and the law note, each with its source and date. */
export async function publicHub(db: Db, industry: string, country: string, locale0?: string) {
  const locale = localeFor(locale0);
  const cat = await getCatalog(db);
  const ind = cat.industries.find((i) => i.slug === industry && i.live);
  const site = cat.sites.find((s) => s.industry === industry && s.country === country.toUpperCase() && s.status === "live");
  if (!ind || !site) throw notFound("hub");
  const facts = ind.countries.find((c) => c.country === site.country);
  const lang = LOCALES[locale as keyof typeof LOCALES].lang;
  return {
    industry: ind.slug,
    country: site.country,
    name: site.label[lang] ?? site.label.en ?? pick(ind.name, locale),
    headline: site.headline[lang] ?? site.headline.en ?? "",
    overview: facts ? pick(facts.overview, locale) : null,
    pains: facts ? facts.pains.map((p) => pick(p, locale)) : [],
    law: facts ? pick(facts.law, locale) : null,
    sources: facts?.sources ?? null,
    url: `${base()}/${locale}/hub/${ind.slug}/${site.country.toLowerCase()}`,
    languages: site.locales,
  };
}
