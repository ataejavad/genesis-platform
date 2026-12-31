import type { Metadata } from "next";
import Link from "next/link";
import { CONSULTING_NEEDS, consultingCopy } from "@/config/consulting-copy";
import { TalkCta } from "@/ui/site/TalkCta";
import { Page3D } from "@/ui/site3d/Page3D";
import "@/ui/site/transformation.css";
import "@/ui/site/scouting.css";
import "@/ui/site/consulting.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = consultingCopy(locale);
  return {
    title: t.meta.title,
    description: t.meta.description,
    keywords: t.meta.keywords,
    alternates: { canonical: `/${locale}/consulting` },
    openGraph: { title: t.meta.title, description: t.meta.description },
  };
}

// Consulting & diagnosis (Javad 2026-12-18): three fixed offers that lead into the AI transformation path; no hourly
// consulting. Every button opens the corner chat on "talk to a person" with the offer as tags → lead (hook
// consulting) + Telegram alert, answered within one working day (process map consulting.request).
export default async function ConsultingPage({ params }: Props) {
  const { locale } = await params;
  const t = consultingCopy(locale);
  const base = process.env.APP_URL ?? "";
  const talk = t.offers.items[0];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: t.meta.title,
      serviceType: t.meta.keywords.slice(0, 2).join(", "),
      description: t.meta.description,
      provider: { "@type": "Organization", name: process.env.SITE_NAME ?? "Legend Partner", url: base || undefined },
      areaServed: "EU",
      url: `${base}/${locale}/consulting`,
      hasOfferCatalog: { "@type": "OfferCatalog", name: t.offers.title, itemListElement: t.offers.items.map((o) => ({ "@type": "Offer", name: o.name, description: o.for, ...(o.id === "talk" ? { price: "0", priceCurrency: "EUR" } : {}) })) },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: t.faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <main className="tf sc cn">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* 3D story (Javad 2026-12-31), then the three offers with their request buttons, how, why and the FAQ */}
      <Page3D name="consulting" locale={locale}>
      <section className="lp-sec" id="offers">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.offers.kicker}</span>
          <h2 className="big">{t.offers.title}</h2>
          <p className="lede">{t.offers.sub}</p>
          <div className="cn-offers">
            {t.offers.items.map((o) => (
              <article key={o.id} id={o.id} className={o.id === "diagnosis" ? "rec" : undefined}>
                <span className="tag">{o.tag}</span>
                <h3>{o.name}</h3>
                <p className="for">{o.for}</p>
                <ul>{o.get.map((g) => <li key={g}>{g}</li>)}</ul>
                <div className="out"><small>{t.offers.outputLabel}</small><b>{o.output}</b></div>
                <div className="price">{o.price}</div>
                <TalkCta label={o.cta} needs={CONSULTING_NEEDS[o.id]} className={o.id === "diagnosis" ? "lp-btn or" : "lp-btn line"} />
              </article>
            ))}
          </div>
          <p className="cn-custom">{t.offers.custom} <Link href={`/${locale}/dedicated#custom`}>{t.offers.customCta} →</Link></p>
        </div>
      </section>

      <section className="lp-sec dark" id="how">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.how.kicker}</span>
          <h2 className="big">{t.how.title}</h2>
          <p className="lede">{t.how.sub}</p>
          <ol className="sc-cycle">
            {t.how.steps.map((x, i) => (
              <li key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-sec paper" id="why">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{t.diff.kicker}</span>
          <h2 className="big">{t.diff.title}</h2>
          <div className="tf-terms cn-diff">
            {t.diff.items.map((x, i) => (
              <article key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </article>
            ))}
          </div>
          <p className="cn-custom"><Link href={`/${locale}/transformation#path`}>{t.diff.path} →</Link></p>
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
          <TalkCta label={t.end.cta} needs={CONSULTING_NEEDS[talk.id]} />
        </div>
      </section>
      </Page3D>
    </main>
  );
}
