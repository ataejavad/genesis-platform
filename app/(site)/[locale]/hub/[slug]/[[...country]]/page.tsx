import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { structureCopy } from "@/config/structure-copy";
import { factsFor, industries, pick } from "@/mock/site";
import { BRAND } from "@/mock/data";
import { getHubDoc } from "@/server/hubs";
import { radarForHub } from "@/server/radar";
import { visitorCountries } from "@/ui/site/country";
import { IndustrySite } from "@/ui/site/IndustrySite";
import { RememberIndustry } from "@/ui/site/Remember";

type Props = { params: Promise<{ locale: string; slug: string; country?: string[] }> };

// /hub/glass/de is the crawlable page for one country; /hub/glass shows the same hub for this visitor's country.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, country } = await params;
  const industry = industries.find((i) => i.slug === slug);
  if (!industry) return {};
  const cc = factsFor(industry, country?.[0] ?? industry.countries[0].country).country;
  const hub = industry.live ? await getHubDoc(getDb(), locale, slug, cc).catch(() => null) : null;
  return {
    title: hub?.doc.name ?? pick(industry.name, locale),
    description: hub?.doc.tagline,
    alternates: { canonical: `/${locale}/hub/${slug}/${cc.toLowerCase()}` },
  };
}

// One site per industry × country (Javad 2026-12-10), all on one brand template; /hub/<industry> picks the visitor's country.
export default async function Hub({ params }: Props) {
  const { locale, slug, country } = await params;
  const industry = industries.find((i) => i.slug === slug);
  if (!industry) {
    // Old industry × country links (glass-de) keep working.
    const [old, cc] = slug.split("-");
    if (cc && industries.some((i) => i.slug === old)) permanentRedirect(`/${locale}/hub/${old}/${cc}`);
    notFound();
  }
  if (country && (country.length > 1 || !industry.countries.some((f) => f.country === country[0].toUpperCase()))) notFound();
  const wanted = country ? [country[0].toUpperCase()] : await visitorCountries(locale);
  const hub = factsFor(industry, wanted.find((cc) => industry.countries.some((f) => f.country === cc)));
  const c = copyFor(locale);
  // Live hubs show the approved hub-builder page (real research with sources); the sample facts fill in until then.
  const approved = industry.live ? await getHubDoc(getDb(), locale, industry.slug, hub.country).catch(() => null) : null;
  let doc = approved?.doc ?? null;
  if (doc) {
    // solutions Javad kept from the daily radar for this industry, with our take, next to the approved hub news
    const kept = await radarForHub(getDb(), doc.nace, locale.slice(0, 2)).catch(() => []);
    if (kept.length) doc = { ...doc, news: [...kept, ...doc.news.filter((n) => !kept.some((k) => k.url === n.url))] };
  }
  return (
    <>
      {industry.live && <RememberIndustry slug={industry.slug} />}
      <IndustrySite locale={locale} industry={industry} facts={hub} doc={doc} s={structureCopy(locale)} c={c} brand={BRAND} />
    </>
  );
}
