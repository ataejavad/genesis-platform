import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { scoutingCopy } from "@/config/scouting-copy";
import { radarKpi, radarPublic } from "@/server/radar";
import "@/ui/site/transformation.css";
import "@/ui/site/scouting.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = scoutingCopy(locale);
  return {
    title: t.meta.title,
    description: t.meta.description,
    keywords: t.meta.keywords,
    alternates: { canonical: `/${locale}/technology-scouting` },
    openGraph: { title: t.meta.title, description: t.meta.description },
  };
}

// Technology Scouting & Integration (Javad 2026-12-12): the Tech updates service (/services) with its own section.
// The live examples and numbers come from the solutions radar rows; the page hides them while there are none.
export default async function TechnologyScoutingPage({ params }: Props) {
  const { locale } = await params;
  const t = scoutingCopy(locale);
  const lang = locale.slice(0, 2);
  const checkup = `/${locale}/checkup?from=tech-scouting`;
  const [picks, kpi] = await Promise.all([radarPublic(getDb(), lang).catch(() => []), radarKpi(getDb()).catch(() => null)]);
  const n = (x: number) => x.toLocaleString(lang);
  const date = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const base = process.env.APP_URL ?? "";
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: t.meta.title,
      serviceType: t.meta.keywords.slice(0, 2).join(", "),
      description: t.meta.description,
      provider: { "@type": "Organization", name: process.env.SITE_NAME ?? "Legend Partner", url: base || undefined },
      areaServed: "EU",
      url: `${base}/${locale}/technology-scouting`,
      offers: { "@type": "Offer", priceCurrency: "EUR", price: "149", priceSpecification: { "@type": "UnitPriceSpecification", price: "149", priceCurrency: "EUR", unitText: "MONTH" } },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: t.faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <main className="tf sc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className="lp-hero">
        <div className="lp-wrap tf-hero">
          <span className="lp-eyebrow">{t.hero.kicker}</span>
          <h1>{t.hero.title[0]} <em>{t.hero.title[1]}</em></h1>
          <p className="lead">{t.hero.lead}</p>
          <div className="ctas">
            <Link className="lp-btn or" href={checkup}>{t.hero.cta} →</Link>
            <a className="lp-btn ghost" href="#cycle">{t.hero.cta2}</a>
          </div>
          <ul className="tf-proof">{t.hero.proof.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </section>

      <section className="lp-sec" id="why">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.why.kicker}</span>
          <h2 className="big sc-h">{t.why.title}</h2>
          <p className="lede">{t.why.sub}</p>
          <div className="tf-terms" style={{ marginTop: 0 }}>
            {t.why.items.map((x, i) => (
              <article key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec dark" id="cycle">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.cycle.kicker}</span>
          <h2 className="big">{t.cycle.title}</h2>
          <p className="lede">{t.cycle.sub}</p>
          <ol className="sc-cycle">
            {t.cycle.steps.map((x, i) => (
              <li key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-sec paper" id="criteria">
        <div className="lp-wrap tf-two">
          <div>
            <span className="lp-eyebrow">{t.criteria.kicker}</span>
            <h2 className="big">{t.criteria.title}</h2>
            <p className="lede" style={{ marginBottom: 20 }}>{t.criteria.sub}</p>
            <ul className="tf-how">
              {t.criteria.items.map((x) => <li key={x.t}><b>{x.t}</b><span>{x.d}</span></li>)}
            </ul>
          </div>
          <div>
            <span className="lp-eyebrow">{t.brief.kicker}</span>
            <h2 className="big">{t.brief.title}</h2>
            <p className="lede" style={{ marginBottom: 20 }}>{t.brief.sub}</p>
            <div className="tf-report sc-brief">
              <div className="hd"><b>{t.brief.card}</b><span>{t.brief.tag}</span></div>
              <ul>
                {t.brief.rows.map((r) => (
                  <li key={r.t}>
                    <em className={r.v}>{t.brief.verdict[r.v]}</em>
                    <div><b>{r.t}</b><small>{r.d}</small></div>
                  </li>
                ))}
              </ul>
              <p className="note">{t.brief.note}</p>
            </div>
          </div>
        </div>
      </section>

      {picks.length > 0 && (
        <section className="lp-sec" id="radar">
          <div className="lp-wrap">
            <span className="lp-eyebrow">{t.live.kicker}</span>
            <h2 className="big">{t.live.title}</h2>
            <p className="lede">{t.live.sub}</p>
            {kpi && kpi.readMonth > 0 && (
              <div className="sc-kpi">
                <div><b className="num">{n(kpi.readMonth)}</b><span>{t.live.read}</span></div>
                {kpi.keptMonth > 0 && <div><b className="num">{n(kpi.keptMonth)}</b><span>{t.live.kept}</span></div>}
              </div>
            )}
            <div className="sc-picks">
              {picks.map((p) => (
                <article key={p.url}>
                  <div className="meta">{date(p.date)}{p.industries.length > 0 && <> · {p.industries.join(" · ")}</>}</div>
                  <h3>{p.title}</h3>
                  {p.take && <p><b>{t.live.take}:</b> {p.take}</p>}
                  <a className="src" href={p.url} target="_blank" rel="noopener nofollow">{t.live.source}: {p.publisher} ↗</a>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="lp-sec paper" id="path">
        <div className="lp-wrap sc-path">
          <div>
            <span className="lp-eyebrow">{t.path.kicker}</span>
            <h2 className="big">{t.path.title}</h2>
            <p className="lede" style={{ marginBottom: 0 }}>{t.path.sub}</p>
          </div>
          <Link className="lp-btn line" href={`/${locale}/transformation#path`}>{t.path.cta} →</Link>
        </div>
      </section>

      <section className="lp-sec" id="faq">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.faq.kicker}</span>
          <h2 className="big">{t.faq.title}</h2>
          <div className="tf-faq">
            {t.faq.items.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec dark">
        <div className="lp-wrap tf-end">
          <h2 className="big">{t.end.title}</h2>
          <p className="lede">{t.end.sub}</p>
          <Link className="lp-btn or" href={checkup}>{t.end.cta} →</Link>
        </div>
      </section>
    </main>
  );
}
