import type { MetadataRoute } from "next";
import { LOCALES } from "@/config/locales";
import { getDb } from "@/db";
import { products } from "@/mock/site";
import { getCatalog } from "@/server/catalog";
import { listIndustrySites } from "@/server/industry-sites";
import { listPublished } from "@/server/content";

export const dynamic = "force-dynamic";

// Every public page in every language: fixed pages, live industry hubs (one URL per country, as their
// canonical says), marketplace listings, then the published content pages.
const FIXED = ["", "/checkup", "/persona", "/packages", "/explore", "/market", "/tools", "/buy-sell", "/services", "/media", "/about", "/partners", "/signup", "/legal"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "";
  // live industry × country sites (approved pages) from the catalogue rows; planned ones are noindex
  await getCatalog();
  const sites = (await listIndustrySites(getDb(), "en-gb").catch(() => [])).filter((s) => s.live);
  const paths = [
    ...FIXED,
    ...sites.map((s) => `/hub/${s.industry}/${s.country.toLowerCase()}`),
    ...products.map((p) => `/market/${p.slug}`),
  ];
  const fixed = Object.keys(LOCALES).flatMap((locale) => paths.map((p) => ({ url: `${base}/${locale}${p}` })));
  const pages = await listPublished(getDb());
  return [...fixed, ...pages.map((p) => ({ url: `${base}/${p.locale}/${p.slug}`, lastModified: p.updatedAt }))];
}
