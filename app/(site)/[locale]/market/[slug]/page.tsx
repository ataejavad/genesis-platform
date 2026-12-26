import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { copyFor } from "@/config/site-copy";
import { tx } from "@/config/tx";
import { pick, products } from "@/mock/site";
import { factsFor } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { getDb } from "@/db";
import { listPackages } from "@/server/projects";
import { visitorCountries } from "@/ui/site/country";
import { OrderBox } from "@/ui/site/OrderBox";
import { offeringsCopy } from "@/config/offerings-copy";
import { type WhiteLabelProduct, whiteLabelProducts } from "@/ui/site/white-label";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = products.find((x) => x.slug === slug) ?? (await whiteLabelProducts()).find((x) => x.slug === slug);
  return p ? { title: pick(p.name, locale), description: pick(p.outcome, locale), alternates: { canonical: `/${locale}/market/${slug}` } } : {};
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ industry?: string; country?: string }> }) {
  const { locale, slug } = await params;
  const { industry, country } = await searchParams;
  const wl = slug.startsWith("wl-") ? (await whiteLabelProducts()).find((x) => x.slug === slug) : undefined;
  if (wl) return <WhiteLabelPage locale={locale} p={wl} industry={industry} country={country} />;
  const p = products.find((x) => x.slug === slug);
  if (!p) notFound();
  const c = copyFor(locale);
  const t = (fa: string, en: string) => tx(locale, fa, en);
  const { industries } = await getCatalog();
  const ind = industries.find((x) => x.slug === industry && p.industries.includes(x.slug)) ?? industries.find((x) => p.industries.includes(x.slug));
  if (!ind || !ind.countries.length) notFound();
  // the buyer's country decides VAT on the order: link → saved choice / site language / IP → the product's first country
  const mine = (await visitorCountries(locale)).find((c) => ind.countries.some((x) => x.country === c));
  const cc = factsFor(ind, country ?? mine ?? p.countries?.[0]).country.toLowerCase();
  // only catalogue packages can be ordered online (no protocol, no sale)
  const pkg = (await listPackages(getDb()).catch(() => [])).find((x) => x.slug === p.slug);
  const delivery = { native: t("داخل داشبورد شما (ساخت خودمان)", "Inside your dashboard (built by us)"), embedded: t("داخل داشبورد شما، با برند ما", "Inside your dashboard, our branding"), sso: t("ورود یک‌کلیکی از داشبورد", "One-click launch from your dashboard") }[p.delivery];
  return (
    <main className="wrap-site section">
      <div className="crumbs"><Link href={`/${locale}/market?industry=${ind.slug}&country=${cc}`}>{c.nav.market} › {pick(ind.name, locale)}</Link></div>
      <div className="grid g-2-1" style={{ alignItems: "start" }}>
        <div className="stack" style={{ gap: 18 }}>
          <div className="row"><span className="ico tile" style={{ padding: 0, width: 56, height: 56, fontSize: 30, placeItems: "center" }}>{p.icon}</span><div><h1 style={{ margin: 0 }}>{pick(p.name, locale)}</h1><div className="muted">{pick(p.kind, locale)} · ★ {p.rating} ({p.reviews}) · <span className="ltr">{p.process}</span></div></div></div>
          <div className="callout ai"><b>{t("نتیجه:", "Outcome:")}</b> {pick(p.outcome, locale)}</div>
          <div className="card"><h3>{t("چطور کار می‌کند", "How it works")}</h3><ol>{p.how.map((s) => <li key={s.en}>{pick(s, locale)}</li>)}</ol>
            <div className="row small"><span className="badge gray">⏱ {t("راه‌اندازی", "Setup")}: {pick(p.setup, locale)}</span><span className="badge gray">🖥 {delivery}</span><span className="badge ok">📐 {t("کیفیت تضمین‌شده با پروتکل", "Quality guaranteed by protocol")} {p.protocol}</span></div>
          </div>
          <div className="card" style={{ aspectRatio: "16/7", display: "grid", placeItems: "center", background: "linear-gradient(135deg, var(--brand-soft), var(--panel))" }}>
            <div className="muted">▶ {t("ویدیوی دمو (۹۰ ثانیه)", "Demo video (90 seconds)")}</div>
          </div>
          <div className="card"><h3>{t("نظر مشتری‌ها", "Customer reviews")}</h3>
            <div className="list"><div className="item"><span className="avatar">T</span><div className="grow">“{t("زمان قیمت‌دهی ما از ۲ روز به ۱۲ دقیقه رسید.", "Our quoting time went from 2 days to 12 minutes.")}”<div className="muted small">Thomas B., Glas Becker GmbH · ★★★★★</div></div></div></div>
          </div>
          {p.faq.length > 0 && <div className="card"><h3>{t("پرسش‌های رایج", "FAQ")}</h3>{p.faq.map((f) => <details key={f.q.en} style={{ marginBottom: 8 }}><summary><b>{pick(f.q, locale)}</b></summary><p className="muted">{pick(f.a, locale)}</p></details>)}</div>}
        </div>
        <OrderBox locale={locale} pkg={pkg ? { slug: pkg.slug, setupEur: pkg.setupEur, monthlyEur: pkg.monthlyEur, direct: pkg.contractMode === "direct" } : null} industry={ind.slug} country={cc} plans={p.plans.map((pl) => ({ name: pl.name, price: pl.price, per: pick(pl.per, locale), features: pl.features.map((f) => pick(f, locale)) }))} />
      </div>
    </main>
  );
}

/**
 * A supplier's package we sell under our own name (white-label, 2026-12-17): only what the package card says (no
 * invented reviews, ratings or demo video); ordering goes to the one supplier behind it, at our price.
 */
async function WhiteLabelPage({ locale, p, industry, country }: { locale: string; p: WhiteLabelProduct; industry?: string; country?: string }) {
  const c = copyFor(locale);
  const w = offeringsCopy(locale).site;
  const { industries } = await getCatalog();
  const ind = industries.find((x) => x.slug === industry && p.industries.includes(x.slug)) ?? industries.find((x) => p.industries.includes(x.slug));
  if (!ind || !ind.countries.length) notFound();
  const mine = (await visitorCountries(locale)).find((cc) => ind.countries.some((x) => x.country === cc) && (!p.countries || p.countries.includes(cc)));
  const cc = factsFor(ind, country ?? mine ?? p.countries?.[0]).country.toLowerCase();
  return (
    <main className="wrap-site section">
      <div className="crumbs"><Link href={`/${locale}/market?industry=${ind.slug}&country=${cc}`}>{c.nav.market} › {pick(ind.name, locale)}</Link></div>
      <div className="grid g-2-1" style={{ alignItems: "start" }}>
        <div className="stack" style={{ gap: 18 }}>
          <div className="row"><span className="ico tile" style={{ padding: 0, width: 56, height: 56, fontSize: 30, placeItems: "center" }}>{p.icon}</span><div><h1 style={{ margin: 0 }}>{pick(p.name, locale)}</h1><div className="muted">{pick(p.kind, locale)}</div></div></div>
          {pick(p.outcome, locale) && <div className="callout ai"><b>{w.outcome}</b> {pick(p.outcome, locale)}</div>}
          {p.how.length > 0 && <div className="card"><h3>{w.includes}</h3><ul>{p.how.map((s, i) => <li key={i}>{pick(s, locale)}</li>)}</ul>
            <div className="row small"><span className="badge gray">⏱ {w.delivery}: {pick(p.setup, locale)}</span><span className="badge ok">✓ {w.ours}</span></div>
          </div>}
        </div>
        <OrderBox locale={locale} pkg={{ slug: p.slug, setupEur: p.monthlyEur ? p.priceEur : 0, monthlyEur: p.monthlyEur }} industry={ind.slug} country={cc} plans={p.plans.map((pl) => ({ name: pl.name, price: pl.price, per: pick(pl.per, locale), features: pl.features.map((f) => pick(f, locale)) }))} />
      </div>
    </main>
  );
}
