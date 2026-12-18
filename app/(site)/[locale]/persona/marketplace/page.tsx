import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { LOCALES } from "@/config/locales";
import { marketplaceCopy } from "@/config/marketplace-copy";
import { flagOf, liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { listListings } from "@/server/marketplace";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { ListCompany, MarketplaceCards } from "@/ui/site/MarketplaceClient";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string }> };
const brand = process.env.SITE_NAME ?? "Legend Partner";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const c = marketplaceCopy(locale);
  return { title: `${c.flow.market} · ${c.title}`, description: c.sub, alternates: { canonical: `/${locale}/persona/marketplace` } };
}

// Persona Marketplace directory (Javad 2026-12-11): real opt-in listings first (our own company is #0), example cards
// clearly labelled, "list your company" as a short conversation. Reached from the Persona page, not the main menu.
export default async function Marketplace({ params }: Props) {
  const { locale } = await params;
  const c = marketplaceCopy(locale);
  const lang = LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
  const dir = LOCALES[locale as keyof typeof LOCALES]?.dir ?? "ltr";
  const db = getDb();
  const [listings, cat, countries, ind] = await Promise.all([listListings(db, { locale }), getCatalog(db), visitorCountries(locale), visitorIndustry().catch(() => undefined)]);
  const industries = liveOf(cat).map((i) => ({ slug: i.slug, name: (i.name as Record<string, string>)[lang] ?? i.name.en }));
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const codes = [...new Set([...cat.sites.map((s) => s.country), ...countries])].filter((x) => /^[A-Z]{2}$/.test(x));
  const countryChips = codes.map((code) => ({ code, label: `${flagOf(code)} ${names.of(code) ?? code}` }));
  const cards = listings.map((l) => ({ id: l.id, name: l.name, country: names.of(l.country) ?? l.country, flag: flagOf(l.country), industry: l.industry, industryName: l.industryName, region: l.region, offers: l.offers, needs: l.needs, website: l.website, own: l.own, trust: l.trust }));
  const mcp = `${process.env.APP_URL ?? ""}/api/mcp`;
  return (
    <main>
      <section className="lp-sec dark lp-mk-hero">
        <div className="lp-wrap">
          <Link className="lp-link back" href={`/${locale}/persona`}>{dir === "rtl" ? "→" : "←"} {c.back}</Link>
          <span className="lp-eyebrow">{c.eyebrow}</span>
          <h1>{c.title}</h1>
          <p className="lede">{c.sub}</p>
          <div className="lp-mk-flow" aria-label={c.flow.caption}>
            <div className="node you">{c.flow.you}</div>
            <div className="link" aria-hidden="true">⇄</div>
            <div className="node hub"><span className="dot" />{c.flow.market}</div>
            <div className="link" aria-hidden="true">⇄</div>
            <div className="node pair"><span>{c.flow.others}</span><span>{c.flow.assistants}</span></div>
          </div>
          <p className="lp-mk-caption">{c.flow.caption}</p>
        </div>
      </section>
      <section className="lp-sec paper">
        <div className="lp-wrap">
          <MarketplaceCards c={c} cards={cards} industries={industries} brand={brand} locale={locale} />
        </div>
      </section>
      <section className="lp-sec dark" id="list">
        <div className="lp-wrap lp-mk-join">
          <div>
            <h2 className="big">{c.list.title}</h2>
            <p className="lede">{c.list.sub}</p>
            <p className="lp-net-trust">🔒 {c.disclosure}</p>
            <p className="lp-net-trust">⇄ {c.agents.replace("{url}", mcp)}</p>
          </div>
          <div className="lp-net-join">
            <ListCompany c={c} brand={brand} locale={locale} countries={countryChips} industries={industries} country0={countries[0] ?? codes[0] ?? "IT"} industry0={ind?.slug ?? null} />
          </div>
        </div>
      </section>
    </main>
  );
}
