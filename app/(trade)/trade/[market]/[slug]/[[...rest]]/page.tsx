import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { regionName, tradeCopy } from "@/config/trade-copy";
import { BRAND } from "@/mock/data";
import { getTradePage, hreflangs, siteLocaleOf, type TradePage as Page } from "@/server/trades";
import { TradeNews, TradePage, type CommunityItem } from "@/ui/trade/TradePage";
import { marketList } from "@/server/market";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ market: string; slug: string; rest?: string[] }> };

const base = () => process.env.APP_URL ?? "";

async function load(props: Props): Promise<Page | null> {
  const { market, slug, rest } = await props.params;
  // only reachable through the public address (proxy.ts); /trade/… itself is not a page
  if ((await headers()).get("x-trade-page") !== "1") return null;
  const r = await getTradePage(getDb(), market, slug, rest ?? []);
  if (r && "redirect" in r) permanentRedirect(r.redirect);
  return r;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await load(props);
  if (!page) return {};
  const country = regionName(page.country, page.lang);
  const fill = (s: string) => s.replace(/\{country\}/g, country);
  const news = page.view === "news";
  const title = news ? `${page.pack.news.title} · ${page.pack.name} · ${country}` : fill(page.pack.seo.title);
  const description = news ? fill(page.pack.news.followText) : fill(page.pack.seo.description);
  const self = `${base()}${news ? page.version.newsPath : page.version.path}`;
  const languages = page.version.indexable ? hreflangs(page.versions, base(), news) : null;
  return {
    title: `${title} · ${BRAND}`,
    description,
    alternates: { canonical: self, ...(languages ? { languages } : {}) },
    openGraph: { title, description, url: self, locale: `${page.lang}_${page.country}`, siteName: BRAND, type: "website", images: ["/brand/og-image.png"] },
    // coming versions, previews and versions nobody from the trade has read stay out of search engines
    robots: page.version.indexable ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export default async function Trade(props: Props) {
  const page = await load(props);
  if (!page) notFound();
  const c = copyFor(siteLocaleOf(page.lang));
  const t = tradeCopy(page.lang);
  const country = regionName(page.country, page.lang);
  const url = `${base()}${page.view === "news" ? page.version.newsPath : page.version.path}`;
  const site = `${base()}/${siteLocaleOf(page.lang)}`;
  // structured data: the page, where it sits, and each service told as it works in this trade (no FAQ: not on page)
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: page.pack.seo.title.replace(/\{country\}/g, country),
      url,
      inLanguage: `${page.lang}-${page.country}`,
      about: { "@type": "Thing", name: page.pack.name },
      dateModified: page.doc?.researchedAt,
      publisher: { "@type": "Organization", name: BRAND, url: base() || undefined },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: BRAND, item: site },
        { "@type": "ListItem", position: 2, name: t.menu.industries, item: `${site}/industries` },
        { "@type": "ListItem", position: 3, name: `${page.pack.name} · ${country}`, item: `${base()}${page.version.path}` },
        ...(page.view === "news" ? [{ "@type": "ListItem", position: 4, name: t.bar.news, item: url }] : []),
      ],
    },
    ...(page.view === "page"
      ? [{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: page.pack.day.kicker,
          itemListElement: page.pack.day.moments
            .filter((m) => !m.country || m.country === page.country)
            .map((m, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Service", name: m.service.label, description: m.how, areaServed: { "@type": "Country", name: country }, provider: { "@type": "Organization", name: BRAND } } })),
        }]
      : []),
  ];
  // partners and community: only companies that chose to list on the marketplace, in this country
  const community: CommunityItem[] =
    page.view === "page"
      ? (await Promise.all((["offer", "need"] as const).map((kind) => marketList(getDb(), { kind, country: page.country, lang: page.lang, limit: 4 }).catch(() => []))))
          .flat()
          .map((x) => ({ kind: x.kind as "need" | "offer", title: x.title, areaName: x.areaName }))
      : [];
  const props2 = { page, brand: BRAND, consent: c.newsletter.consent.replace("{brand}", BRAND), consentNeeded: c.newsletter.consentNeeded, error: c.newsletter.error, ok: c.newsletter.ok, community };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {page.view === "news" ? <TradeNews {...props2} /> : <TradePage {...props2} />}
    </>
  );
}
