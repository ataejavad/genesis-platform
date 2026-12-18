import Link from "next/link";
import { whiteLabelProducts } from "@/ui/site/white-label";
import { copyFor } from "@/config/site-copy";
import { tx } from "@/config/tx";
import { LOCALES, isLocale } from "@/config/locales";
import { pick, productsFor } from "@/mock/site";
import { factsFor, liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { CountrySwitch } from "@/ui/site/CountrySwitch";
import { CustomBand } from "@/ui/site/CustomSection";

// Industry-specific marketplace (doc 15 §6ه.5): no generic aisle, the visitor picks an industry first.
export default async function Market({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ industry?: string; country?: string }> }) {
  const { locale } = await params;
  const { industry, country } = await searchParams;
  const c = copyFor(locale);
  // The visitor's own pick or saved industry; nobody gets a default industry (Javad 2026-12-13: the mother site stays generic).
  const liveIndustries = liveOf(await getCatalog());
  const current = liveIndustries.find((i) => i.slug === industry) ?? (await visitorIndustry());
  const wanted = country ? [country.toUpperCase()] : await visitorCountries(locale);
  const facts = current && factsFor(current, wanted.find((cc) => current.countries.some((f) => f.country === cc)));
  // our catalogue products plus suppliers' packages we sell under our name (white-label, after our check)
  const wl = current && facts ? (await whiteLabelProducts()).filter((p) => p.industries.includes(current.slug) && (!p.countries || p.countries.includes(facts.country))) : [];
  const list = current && facts ? [...productsFor(current.slug, facts.country), ...wl] : [];
  const q = (cc: string) => `?industry=${current?.slug}&country=${cc.toLowerCase()}`;
  return (
    <main className="wrap-site section">
      <h1>{c.market.title}</h1>
      <p className="muted">{c.market.sub}</p>
      <div className="row" style={{ margin: "16px 0 24px" }} role="group" aria-label={c.market.pick}>
        <b className="small">{c.market.pick}:</b>
        {liveIndustries.map((i) => (
          <Link key={i.slug} href={`/${locale}/market?industry=${i.slug}`} className="chip" aria-current={i.slug === current?.slug ? "true" : undefined} style={i.slug === current?.slug ? { borderColor: "var(--brand)", background: "var(--brand-soft)" } : undefined}>
            {i.icon} {pick(i.name, locale)}
          </Link>
        ))}
        <span className="spacer" />
        {current && facts && (
          <CountrySwitch
            lang={isLocale(locale) ? LOCALES[locale].lang : "en"}
            label={tx(locale, "کشور", "Country")}
            current={facts.country}
            options={current.countries.map((f) => ({ code: f.country, flag: f.flag, href: `/${locale}/market${q(f.country)}` }))}
          />
        )}
      </div>
      {!current && <div className="card empty">{c.market.pick} ↑</div>}
      {current && facts && (
        <div className="grid g2">
          {list.map((p) => (
            <Link key={p.slug} className="tile" href={`/${locale}/market/${p.slug}${q(facts!.country)}`}>
              <div className="row"><span className="ico">{p.icon}</span><div style={{ flex: 1 }}><b>{pick(p.name, locale)}</b><div className="muted small">{pick(p.kind, locale)}{p.process && <> · <span className="ltr">{p.process}</span></>}</div></div>{p.reviews > 0 && <span className="badge">★ {p.rating}</span>}</div>
              <div>{pick(p.outcome, locale)}</div>
              <div className="row small">
                <b>{c.market.from} €{p.plans[0].price}</b><span className="muted">{pick(p.plans[0].per, locale)}</span>
                <span className="spacer" />
                <span className="badge gray">⏱ {pick(p.setup, locale)}</span>
                {p.protocol && <span className="badge ok">📐 {tx(locale, "پروتکل", "Protocol")} {p.protocol}</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
      <CustomBand locale={locale} />
      <p className="muted small" style={{ marginTop: 18 }}>
        {tx(locale, "برای ایجنت‌های خریدار: همین فهرست به‌صورت ماشین‌خوان در ", "For buyer agents: the same catalogue is machine-readable at ")}<a className="ltr" href="/api/v1/catalog">/api/v1/catalog</a>
      </p>
    </main>
  );
}
