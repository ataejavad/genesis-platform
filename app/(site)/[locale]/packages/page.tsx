import type { Metadata } from "next";
import Link from "next/link";
import { visitorCountries } from "@/ui/site/country";
import { getDb } from "@/db";
import { listIndustrySites } from "@/server/industry-sites";
import { structureCopy } from "@/config/structure-copy";
import { Levels, SiteCards } from "@/ui/site/Structure";
import { TransformationPathNote } from "@/ui/site/Transformation";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = structureCopy((await params).locale);
  return { title: s.packages.title, description: s.packages.sub };
}

// Packages = Persona levels L1–L5 plus one industry package per industry site. No prices for now (Javad 2026-12-10).
export default async function PackagesPage({ params }: Props) {
  const { locale } = await params;
  const s = structureCopy(locale);
  const sites = await listIndustrySites(getDb(), locale).catch(() => []);
  return (
    <main>
      <section className="lp-sec dark">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.persona}</span>
          <h1 style={{ fontSize: 52, lineHeight: 1.05, margin: "0 0 14px", color: "#fff" }}>{s.packages.title}</h1>
          <p className="lede">{s.packages.sub}</p>
          <Levels s={s} locale={locale} />
          <TransformationPathNote locale={locale} />
          <p className="small" style={{ color: "var(--ink-muted)", marginTop: 18 }}>{s.packages.priceNote}</p>
        </div>
      </section>
      <section className="lp-sec">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.industry}</span>
          <h2 className="big">{s.packages.industry}</h2>
          <p className="lede">{s.packages.industrySub}</p>
          <SiteCards s={s} locale={locale} sites={sites} countries={await visitorCountries(locale)} />
          <div style={{ marginTop: 32 }}><Link className="lp-btn or" href={`/${locale}/checkup`}>{s.nav.cta} →</Link></div>
        </div>
      </section>
    </main>
  );
}
