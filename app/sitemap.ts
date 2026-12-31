import type { MetadataRoute } from "next";
import { LOCALES } from "@/config/locales";
import { getDb } from "@/db";
import { products } from "@/mock/site";
import { getCatalog } from "@/server/catalog";
import { listIndustrySites } from "@/server/industry-sites";
import { listPublished } from "@/server/content";
import { publicMedia } from "@/server/media";
import { hreflangs, sitemapTradeVersions } from "@/server/trades";

export const dynamic = "force-dynamic";

// Every public page in every language: fixed pages, live industry hubs (one URL per country, as their
// canonical says), marketplace listings, then the published content pages.
const FIXED = ["", "/transformation", "/technology-scouting", "/consulting", "/checkup", "/persona", "/marketplace", "/explore", "/market", "/customer-finding", "/dedicated", "/packages", "/industries", "/buy-sell", "/services", "/media", "/media/future", "/about", "/partners", "/investors", "/signup", "/legal"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "";
  // live industry × country sites (approved pages) from the catalogue rows; planned ones are noindex
  await getCatalog();
  // industry pages per country × language (/it-it/settori/carpenteria-metallica): only indexable versions, each with its
  // language cluster; an old hub address that moved there is left out (it answers with a 301)
  const trade = await sitemapTradeVersions(getDb()).catch(() => []);
  const moved = new Set(trade.map((v) => `${v.industry}/${v.country}`));
  const tradeUrls = trade.flatMap((v) => {
    const cluster = trade.filter((x) => x.industry === v.industry);
    return [
      { url: `${base}${v.path}`, alternates: { languages: hreflangs(cluster, base) ?? {} } },
      { url: `${base}${v.newsPath}`, alternates: { languages: hreflangs(cluster, base, true) ?? {} } },
    ];
  });
  const sites = (await listIndustrySites(getDb(), "en-gb").catch(() => [])).filter((s) => s.live && !moved.has(`${s.industry}/${s.country}`));
  const paths = [
    ...FIXED,
    ...sites.map((s) => `/hub/${s.industry}/${s.country.toLowerCase()}`),
    ...products.map((p) => `/market/${p.slug}`),
  ];
  const fixed = Object.keys(LOCALES).flatMap((locale) => paths.map((p) => ({ url: `${base}/${locale}${p}` })));
  const pages = await listPublished(getDb());
  // each Insights post has its own page (2026-12-11)
  const posts = (await publicMedia(getDb()).catch(() => [])).flatMap((m) => Object.keys(LOCALES).map((locale) => ({ url: `${base}/${locale}/media/${m.id}`, lastModified: m.publishedAt ?? undefined })));
  return [...fixed, ...tradeUrls, ...posts, ...pages.map((p) => ({ url: `${base}/${p.locale}/${p.type === "future" ? `media/${p.slug}` : p.slug}`, lastModified: p.updatedAt }))];
}
