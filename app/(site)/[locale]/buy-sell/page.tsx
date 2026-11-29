import type { Metadata } from "next";
import Link from "next/link";
import { BUY_SELL_HOOKS, buySellCopy, type Offer } from "@/config/buy-sell-copy";
import { LOCALES, isLocale } from "@/config/locales";
import { visitorCountries } from "@/ui/site/country";
import { JoinList } from "@/ui/site/JoinList";

const brand = process.env.SITE_NAME ?? "Legend Partner";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const c = buySellCopy(locale);
  return { title: c.title, description: c.sub, alternates: { canonical: `/${locale}/buy-sell` } };
}

// Service line "Buy smarter, get found" (doc 13 category 5): buyers first (early access), sellers on a waiting list.
export default async function BuySell({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const c = buySellCopy(locale);
  const country = (await visitorCountries(locale))[0] ?? (isLocale(locale) ? LOCALES[locale].country : "IT");
  const card = (o: Offer) => (
    <section key={o.id} className="card stack" style={{ gap: 14 }} aria-labelledby={`${o.id}-title`}>
      <div className="row"><h2 id={`${o.id}-title`} style={{ margin: 0 }}>{o.title}</h2><span className="spacer" /><span className={`badge ${o.id === "buyer" ? "ok" : "gray"}`}>{o.status}</span></div>
      <div className="callout ai">{o.outcome}</div>
      <div><h3>{c.how}</h3><ol>{o.steps.map((s) => <li key={s}>{s}</li>)}</ol></div>
      <div><h3>{c.dataTitle}</h3><p className="muted">{o.data}</p></div>
      <div>
        <h3>{c.priceTitle}</h3>
        <div className="list">{o.prices.map((p) => <div key={p.name} className="item"><div className="grow"><b>{p.name}</b> · <b>{p.price}</b><div className="muted small">{p.what}</div></div></div>)}</div>
      </div>
      {o.id === "buyer" && <Link className="btn primary" href={`/${locale}/checkup`}>{o.cta}</Link>}
      {o.id === "seller" && <b className="small">{o.cta}</b>}
      <JoinList copy={c.join} hook={BUY_SELL_HOOKS[o.id]} brand={brand} locale={locale} country={country} />
    </section>
  );
  return (
    <main className="wrap-site section">
      <h1>{c.title}</h1>
      <p className="sub muted">{c.sub}</p>
      <div className="grid g2" style={{ alignItems: "start", marginTop: 20 }}>
        {card(c.buyer)}
        {card(c.seller)}
      </div>
      <p className="muted small" style={{ marginTop: 18 }}>🔒 {c.note}</p>
    </main>
  );
}
