import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { PLANNED_SITES, siteLabel, type SiteRow } from "@/config/site-structure";
import { structureCopy } from "@/config/structure-copy";
import { factsFor, industries } from "@/mock/site";
import { BRAND } from "@/mock/data";
import { getHubDoc } from "@/server/hubs";
import { listIndustrySites } from "@/server/industry-sites";
import { radarForHub } from "@/server/radar";
import { visitorCountries } from "@/ui/site/country";
import { IndustrySite } from "@/ui/site/IndustrySite";
import { RememberIndustry } from "@/ui/site/Remember";

type Props = { params: Promise<{ locale: string; slug: string; country?: string[] }> };

// One site per industry × country (Javad 2026-12-10), all on one brand template. A site exists once its research page is
// approved (src/server/industry-sites.ts); /hub/<industry> picks the visitor's country among that industry's sites.
async function resolve(locale: string, slug: string, country?: string[]) {
  if (country && country.length > 1) return null;
  const sites = (await listIndustrySites(getDb(), locale).catch(() => [] as SiteRow[])).filter((x) => x.industry === slug);
  const mock = industries.find((i) => i.slug === slug);
  let cc = country?.[0]?.toUpperCase();
  if (!cc) {
    const wanted = await visitorCountries(locale);
    cc = wanted.find((w) => sites.some((x) => x.country === w)) ?? sites[0]?.country ?? (mock && factsFor(mock, wanted.find((w) => mock.countries.some((f) => f.country === w))).country);
  }
  if (!cc) return null;
  const doc = (await getHubDoc(getDb(), locale, slug, cc).catch(() => null))?.doc ?? null;
  const facts = mock?.countries.find((f) => f.country === cc);
  let site = sites.find((x) => x.country === cc);
  if (!site) {
    // a planned site or a prototype industry: shown as a preview, never as a live site
    const plan = PLANNED_SITES.find((p) => p.industry === slug && p.country === cc);
    const lang = locale.slice(0, 2) as "en";
    if (!plan && !facts) return null;
    site = plan
      ? { industry: slug, country: cc, label: siteLabel(plan.label[lang] ?? plan.label.en, cc, locale), headline: plan.headline[lang] ?? plan.headline.en, live: false }
      : { industry: slug, country: cc, label: siteLabel(mock!.name[lang] ?? mock!.name.en, cc, locale), headline: facts!.overview[lang] ?? facts!.overview.en, live: false };
  }
  return { site, doc, facts, mock };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, country } = await params;
  const r = await resolve(locale, slug, country);
  if (!r) return {};
  return {
    title: r.site.label,
    description: r.doc?.tagline ?? r.site.headline,
    alternates: { canonical: `/${locale}/hub/${slug}/${r.site.country.toLowerCase()}` },
    ...(r.site.live ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function Hub({ params }: Props) {
  const { locale, slug, country } = await params;
  const r = await resolve(locale, slug, country);
  if (!r) {
    // Old industry × country links (glass-de) keep working.
    const [old, cc] = slug.split("-");
    if (cc && industries.some((i) => i.slug === old)) permanentRedirect(`/${locale}/hub/${old}/${cc}`);
    notFound();
  }
  let doc = r.doc;
  if (doc) {
    // solutions Javad kept from the daily radar for this industry, with our take, next to the approved site news
    const kept = await radarForHub(getDb(), doc.nace, locale.slice(0, 2)).catch(() => []);
    if (kept.length) doc = { ...doc, news: [...kept, ...doc.news.filter((n) => !kept.some((k) => k.url === n.url))] };
  }
  return (
    <>
      {r.site.live && <RememberIndustry slug={slug} />}
      <IndustrySite locale={locale} site={r.site} facts={r.facts} doc={doc} s={structureCopy(locale)} c={copyFor(locale)} brand={BRAND} />
    </>
  );
}
