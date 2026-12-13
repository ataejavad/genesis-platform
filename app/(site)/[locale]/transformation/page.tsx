import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { LEVELS } from "@/config/site-structure";
import { structureCopy } from "@/config/structure-copy";
import { transformationCopy } from "@/config/transformation-copy";
import { customCopy } from "@/config/custom-copy";
import { CustomSection } from "@/ui/site/CustomSection";
import { pick } from "@/mock/site";
import { listIndustrySites } from "@/server/industry-sites";
import { visitorCountries } from "@/ui/site/country";
import { Groups, SiteCards } from "@/ui/site/Structure";
import { ScoutingStrip } from "@/ui/site/Scouting";
import "@/ui/site/transformation.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = transformationCopy(locale);
  return {
    title: t.meta.title,
    description: t.meta.description,
    keywords: [...t.meta.keywords, ...customCopy(locale).keywords],
    alternates: { canonical: `/${locale}/transformation` },
    openGraph: { title: t.meta.title, description: t.meta.description },
  };
}

// Digital & AI transformation (Javad 2026-12-12): one of our basic services, with its own section of the site.
// The searched terms are named; every line under them names a result. Stages = levels L1–L4 (L1 free check-up; Persona is the paid L5).
export default async function TransformationPage({ params }: Props) {
  const { locale } = await params;
  const t = transformationCopy(locale);
  const s = structureCopy(locale);
  const cs = customCopy(locale);
  // the dedicated-solution question is part of the page's FAQ (and its FAQPage data)
  const faq = [...t.faq.items, cs.faq];
  const checkup = `/${locale}/checkup?from=transformation`;
  const sites = await listIndustrySites(getDb(), locale).catch(() => []);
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
      url: `${base}/${locale}/transformation`,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <main className="tf">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className="lp-hero">
        <div className="lp-wrap tf-hero">
          <span className="lp-eyebrow">{t.hero.kicker}</span>
          <h1>{t.hero.title[0]} <em>{t.hero.title[1]}</em></h1>
          <p className="lead">{t.hero.lead}</p>
          <div className="ctas">
            <Link className="lp-btn or" href={checkup}>{t.hero.cta} →</Link>
            <a className="lp-btn ghost" href="#path">{t.hero.cta2}</a>
          </div>
          <ul className="tf-proof">{t.hero.proof.map((p) => <li key={p}>{p}</li>)}</ul>
          <p className="tf-custom-link"><a href="#custom">{cs.chat} →</a></p>
        </div>
      </section>

      <section className="lp-sec" id="what">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.terms.kicker}</span>
          <h2 className="big">{t.terms.title}</h2>
          <div className="tf-terms">
            {t.terms.items.map((x, i) => (
              <article key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec paper" id="results">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.outcomes.kicker}</span>
          <h2 className="big">{t.outcomes.title}</h2>
          <p className="lede">{t.outcomes.sub}</p>
          <div className="lp-doors">
            {t.outcomes.items.map((d, i) => (
              <div key={d.k} className={`lp-door ${i === 2 ? "hl" : ""}`}>
                <span className="num">0{i + 1}</span>
                <span className="k">{d.k}</span>
                <h3>{d.t}</h3>
                <p>{d.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec dark" id="path">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.path.kicker}</span>
          <h2 className="big">{t.path.title}</h2>
          <p className="lede">{t.path.sub}</p>
          <ol className="tf-path">
            {t.path.stages.map((st, i) => {
              const l = LEVELS.find((x) => x.id === st.id);
              return (
                <li key={st.id} className={l?.free ? "free" : ""}>
                  <div className="hd"><span className="lv">{l?.level}</span><h3>{l ? pick(l.name, locale) : st.id}</h3></div>
                  <div className="lp-bar"><i style={{ width: `${(i + 1) * 25}%` }} /></div>
                  <dl>
                    <dt>{t.path.get}</dt><dd>{st.get}</dd>
                    <dt>{t.path.measure}</dt><dd className="m">{st.measure}</dd>
                  </dl>
                </li>
              );
            })}
          </ol>
          <div style={{ marginTop: 32 }}><Link className="lp-btn or" href={checkup}>{t.path.cta} →</Link></div>
        </div>
      </section>

      <section className="lp-sec" id="areas">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.areas.kicker}</span>
          <h2 className="big">{t.areas.title}</h2>
          <p className="lede">{t.areas.sub}</p>
          <Groups s={s} locale={locale} query="?from=transformation" />
        </div>
      </section>

      {/* Technology Scouting & Integration (Javad 2026-12-12): keeps the transformation current */}
      <section className="lp-sec dark" id="technology-scouting">
        <div className="lp-wrap">
          <ScoutingStrip locale={locale} />
        </div>
      </section>

      <section className="lp-sec paper" id="how">
        <div className="lp-wrap tf-two">
          <div>
            <span className="lp-eyebrow">{t.how.kicker}</span>
            <h2 className="big">{t.how.title}</h2>
            <ul className="tf-how">
              {t.how.items.map((x) => <li key={x.t}><b>{x.t}</b><span>{x.d}</span></li>)}
            </ul>
          </div>
          <div>
            <span className="lp-eyebrow">{t.report.kicker}</span>
            <h2 className="big">{t.report.title}</h2>
            <p className="lede" style={{ marginBottom: 20 }}>{t.report.sub}</p>
            <div className="tf-report" role="img" aria-label={`${t.report.card} (${t.report.tag}). ${t.report.kpis.map((k) => `${k.v} ${k.l}`).join(", ")}.`}>
              <div className="hd"><b>{t.report.card}</b><span>{t.report.tag}</span></div>
              <div className="kp">{t.report.kpis.map((k, i) => <div key={k.l} className={i === 0 ? "o" : ""}><b className="num">{k.v}</b><span>{k.l}</span></div>)}</div>
              <p className="note">{t.report.note}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-sec dark" id="custom">
        <div className="lp-wrap">
          <CustomSection locale={locale} from="transformation" />
        </div>
      </section>

      {sites.length > 0 && (
        <section className="lp-sec" id="industries">
          <div className="lp-wrap">
            <span className="lp-eyebrow">{t.industry.kicker}</span>
            <h2 className="big">{t.industry.title}</h2>
            <p className="lede">{t.industry.sub}</p>
            <SiteCards s={s} locale={locale} sites={sites} countries={await visitorCountries(locale)} />
          </div>
        </section>
      )}

      <section className="lp-sec paper" id="faq">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.faq.kicker}</span>
          <h2 className="big">{t.faq.title}</h2>
          <div className="tf-faq">
            {faq.map((f) => (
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
