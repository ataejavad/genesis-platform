import { whiteLabelProducts } from "@/ui/site/white-label";
import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { pathCopy } from "@/config/path";
import { structureCopy } from "@/config/structure-copy";
import { transformationCopy } from "@/config/transformation-copy";
import { customCopy } from "@/config/custom-copy";
import { Page3D } from "@/ui/site3d/Page3D";
import { listIndustrySites } from "@/server/industry-sites";
import { visitorCountries } from "@/ui/site/country";
import { Groups, SiteCards } from "@/ui/site/Structure";
import { ScoutingStrip } from "@/ui/site/Scouting";
import { ConsultingStrip } from "@/ui/site/Consulting";
import { PathTable } from "@/ui/site/Path";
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
// The searched terms are named; every line under them names a result. The path = levels L0–L5 (src/config/path.ts):
// L0 free check-up … L5 Persona (paid), measured as the share of 12 core processes that run on their own.
export default async function TransformationPage({ params }: Props) {
  const { locale } = await params;
  const t = transformationCopy(locale);
  const s = structureCopy(locale);
  const cs = customCopy(locale);
  const pc = pathCopy(locale);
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

      {/* the path L0–L5 as the 3D story (Javad 2026-12-31); the FAQ with its search terms stays for search engines */}
      <Page3D name="path" locale={locale}>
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
      </Page3D>
    </main>
  );
}
