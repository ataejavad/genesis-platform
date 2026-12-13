import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FUTURE_AXES, type FutureAxis, futureCopy, futureImage } from "@/config/future";
import { isLocale } from "@/config/locales";
import { copyFor } from "@/config/site-copy";
import { getDb } from "@/db";
import { listFuture } from "@/server/future";
import { InsightGrid } from "@/ui/site/Insights";
import { futureInsight } from "@/ui/site/insight-items";
import { KeepFrom } from "@/ui/site/SiteClient";
import "@/ui/site/transformation.css";
import "@/ui/site/future.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ a?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = futureCopy(locale);
  return { title: t.meta.title, description: t.meta.description, keywords: t.meta.keywords, alternates: { canonical: `/${locale}/media/future` }, openGraph: { title: t.meta.title, description: t.meta.description } };
}

// Insights › Future research (Javad 2026-12-13): the future of work, business, agentic commerce and autonomous companies,
// each piece tied to what a company does now. Pieces come from Postgres (type "future", approved by Javad); this page
// lists them as the Insights mosaic, by research area, with the newsletter hook and the free check.
export default async function FuturePage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { a } = await searchParams;
  const t = futureCopy(locale);
  const c = copyFor(locale);
  const axis = FUTURE_AXES.includes(a as FutureAxis) ? (a as FutureAxis) : null;
  const all = await listFuture(getDb(), locale).catch(() => []);
  const items = (axis ? all.filter((f) => f.doc.axis === axis) : all).map((f) => futureInsight(f, locale, c));
  const base = process.env.APP_URL ?? "";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: t.meta.title,
    description: t.meta.description,
    inLanguage: locale,
    url: `${base}/${locale}/media/future`,
    isPartOf: { "@type": "WebPage", name: c.media.title, url: `${base}/${locale}/media` },
    hasPart: all.slice(0, 20).map((f) => ({ "@type": "Article", headline: f.title, url: `${base}/${locale}/media/future/${f.slug}`, datePublished: f.publishedAt?.toISOString() })),
  };
  return (
    <main className="tf fr">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <KeepFrom value="future-section" />

      <section className="lp-hero">
        <div className="lp-wrap tf-hero">
          <nav className="fr-crumb" aria-label={c.media.title}><Link href={`/${locale}/media`}>{c.media.title}</Link> / <span>{t.label}</span></nav>
          <span className="lp-eyebrow">{t.hero.kicker}</span>
          <h1>{t.hero.title[0]} <em>{t.hero.title[1]}</em></h1>
          <p className="lead">{t.hero.lead}</p>
          <div className="ctas">
            <a className="lp-btn or" href="#future-newsletter">{t.hero.cta}</a>
            <a className="lp-btn ghost" href="#latest">{t.hero.cta2} ↓</a>
          </div>
        </div>
      </section>

      <section className="lp-sec fr-axes-sec">
        <div className="lp-wrap">
          <h2 className="fr-h">{t.axes.title}</h2>
          <ul className="fr-axes">
            {FUTURE_AXES.map((x) => (
              <li key={x}>
                <Link href={axis === x ? `/${locale}/media/future#latest` : `/${locale}/media/future?a=${x}#latest`} className={axis === x ? "on" : ""} aria-current={axis === x ? "true" : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={futureImage(x)} alt="" width={1200} height={600} loading="lazy" />
                  <b>{t.axes.items[x].name}</b>
                  <span>{t.axes.items[x].d}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="lp-sec fr-latest" id="latest">
        <div className="lp-wrap">
          <div className="fr-row">
            <h2 className="fr-h">{axis ? t.axes.items[axis].name : t.latest.title}</h2>
            {axis && <Link className="lp-btn line sm" href={`/${locale}/media/future#latest`}>{t.axes.all}</Link>}
          </div>
          {items.length ? <InsightGrid items={items} locale={locale} feature={!axis} /> : <div className="card muted">{t.latest.empty}</div>}
        </div>
      </section>

      <section className="lp-sec paper">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.method.kicker}</span>
          <h2 className="fr-h">{t.method.title}</h2>
          <div className="tf-terms">
            {t.method.items.map((x, i) => (
              <article key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec" id="future-newsletter">
        <div className="lp-wrap fr-hook">
          <div>
            <h2 className="fr-h">{t.hook.title}</h2>
            <p className="muted">{t.hook.sub}</p>
          </div>
          {/* the sign-up form itself is the footer's, right below (one form per page) */}
          <div className="fr-hook-go">
            <a className="lp-btn or" href="#newsletter">{t.hero.cta} ↓</a>
            <Link className="fr-check" href={`/${locale}/checkup?from=future-section`}>{t.hook.check} →</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
