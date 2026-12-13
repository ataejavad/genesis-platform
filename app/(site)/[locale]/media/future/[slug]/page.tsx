import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { futureCopy, futureImage } from "@/config/future";
import { isLocale } from "@/config/locales";
import { copyFor } from "@/config/site-copy";
import { getDb } from "@/db";
import { getFuture, listFuture } from "@/server/future";
import { InsightGrid, fmtDate } from "@/ui/site/Insights";
import { futureInsight } from "@/ui/site/insight-items";
import { KeepFrom } from "@/ui/site/SiteClient";
import "@/ui/site/future.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }> };
const siteName = process.env.SITE_NAME ?? "Legend Partner";

/** Persian pages show Persian digits; the stored text keeps Western digits so the figure check can compare languages. */
const digits = (locale: string) => (s: string) => (locale.startsWith("fa") ? s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : s);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const f = await getFuture(getDb(), locale, slug).catch(() => null);
  if (!f) return {};
  const n = digits(locale);
  return { title: n(f.title), description: f.summary ? n(f.summary) : undefined, alternates: { canonical: `/${locale}/media/future/${slug}` }, openGraph: { title: n(f.title), description: f.summary ? n(f.summary) : undefined, type: "article", images: [futureImage(f.doc.axis)] } };
}

// One future-research piece: what is already visible (with sources), the picture at the horizon (a scenario), what it
// means for a company, three steps now; then the free check, the newsletter and the sources. Content: content_items (type future).
export default async function FuturePiecePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const f = await getFuture(getDb(), locale, slug).catch(() => null);
  if (!f) notFound();
  const t = futureCopy(locale);
  const c = copyFor(locale);
  const n = digits(locale);
  const d = f.doc;
  const axis = t.axes.items[d.axis];
  const year = n(String(d.horizon));
  const from = `future-${slug}`.slice(0, 40);
  const more = (await listFuture(getDb(), locale).catch(() => [])).filter((x) => x.slug !== slug).slice(0, 3).map((x) => futureInsight(x, locale, c));
  const base = process.env.APP_URL ?? "";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: f.title,
    description: f.summary ?? undefined,
    inLanguage: locale,
    datePublished: f.publishedAt?.toISOString(),
    dateModified: f.updatedAt.toISOString(),
    image: `${base}${futureImage(d.axis)}`,
    url: `${base}/${locale}/media/future/${slug}`,
    about: axis.name,
    publisher: { "@type": "Organization", name: siteName, url: base || undefined },
    citation: d.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, publisher: s.name, url: s.url })),
  };
  const cite = (i: number) => {
    const s = d.sources[i];
    return s ? <a className="fr-cite" href={`#src-${i + 1}`} title={s.name}>[{n(String(i + 1))}]</a> : null;
  };
  return (
    <main className="fr fr-piece">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <KeepFrom value={from} />
      <header className="lp-hero fr-piece-hero">
        <div className="lp-wrap fr-col">
          <nav className="fr-crumb" aria-label={c.media.title}>
            <Link href={`/${locale}/media`}>{c.media.title}</Link> / <Link href={`/${locale}/media/future`}>{t.label}</Link> / <Link href={`/${locale}/media/future?a=${d.axis}#latest`}>{axis.name}</Link>
          </nav>
          <span className="lp-eyebrow">{t.label} · {axis.name}</span>
          <h1>{n(f.title)}</h1>
          <p className="lead">{n(d.lead)}</p>
          <div className="fr-meta">
            <span>{fmtDate(f.publishedAt, locale)}</span>
            <span>{n(t.article.minutes.replace("{n}", String(f.minutes)))}</span>
            <span>{t.article.horizon.replace("{year}", year)}</span>
          </div>
        </div>
      </header>

      <div className="lp-wrap fr-col fr-body">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="fr-cover" src={futureImage(d.axis)} alt={axis.alt} width={1200} height={600} />

        <section>
          <h2>{t.article.visible}</h2>
          <ul className="fr-signals">
            {d.signals.map((s) => <li key={s.text}>{n(s.text)} {cite(s.source)}</li>)}
          </ul>
        </section>

        <section>
          <h2>{t.article.picture.replace("{year}", year)}</h2>
          {d.scenario.map((p) => <p key={p}>{n(p)}</p>)}
        </section>

        <section>
          <h2>{t.article.means}</h2>
          <div className="fr-impact">
            {d.impact.map((x) => (
              <article key={x.t}>
                <h3>{n(x.t)}</h3>
                <p>{n(x.d)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="fr-now">
          <h2>{t.article.now}</h2>
          <ol>
            {d.actions.map((x) => (
              <li key={x.t}>
                <b>{n(x.t)}</b>
                <span>{n(x.d)}</span>
              </li>
            ))}
          </ol>
        </section>

        <aside className="fr-cta">
          <div>
            <b>{t.article.check}</b>
            <span>{t.article.checkSub}</span>
          </div>
          <Link className="lp-btn or" href={`/${locale}/checkup?from=${from}`}>{c.media.checkup} →</Link>
        </aside>

        <section className="fr-sources" id="sources">
          <h2>{t.article.sources}</h2>
          <ol>
            {d.sources.map((s, i) => (
              <li key={s.url} id={`src-${i + 1}`} dir="ltr">
                <b>{s.name}</b>{s.date ? ` (${s.date})` : ""}: <a href={s.url} target="_blank" rel="noopener nofollow">{s.title}</a>
              </li>
            ))}
          </ol>
          <p className="muted small">{t.article.note}</p>
        </section>

        <section className="fr-hook" id="future-newsletter">
          <div>
            <h2>{t.hook.title}</h2>
            <p className="muted">{t.hook.sub}</p>
          </div>
          {/* the sign-up form itself is the footer's, right below (one form per page) */}
          <div className="fr-hook-go"><a className="lp-btn or" href="#newsletter">{t.hero.cta} ↓</a></div>
        </section>
      </div>

      {more.length > 0 && (
        <section className="lp-sec paper">
          <div className="lp-wrap">
            <div className="fr-row">
              <h2 className="fr-h">{t.article.more}</h2>
              <Link className="lp-btn line sm" href={`/${locale}/media/future`}>{t.article.back} →</Link>
            </div>
            <InsightGrid items={more} locale={locale} />
          </div>
        </section>
      )}
    </main>
  );
}
