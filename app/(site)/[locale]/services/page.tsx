import type { Metadata } from "next";
import Link from "next/link";
import { homeCopy } from "@/config/home-copy";
import { HomeHow, Journey, SingleServices, Ways } from "@/ui/site/HomePath";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const p = homeCopy(locale).page;
  return { title: p.title, description: p.sub, alternates: { canonical: `/${locale}/services` } };
}

// Every service of the company in one place (Javad 2026-12-26): the journey L0–L5 with each service inside its level,
// the three ways to work with us, then every single service with its level (rejected services are not listed).
export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const hc = homeCopy(locale);
  return (
    <main>
      <section className="lp-sec tight" style={{ paddingBottom: 0 }}>
        <div className="lp-wrap">
          <h1 style={{ fontSize: 48, lineHeight: 1.05, margin: "0 0 14px" }}>{hc.page.title}</h1>
          <p className="lede" style={{ marginBottom: 0 }}>{hc.page.sub}</p>
        </div>
      </section>
      <Journey c={hc} locale={locale} showAll={false} />
      <Ways c={hc} locale={locale} />
      <section className="lp-sec" id="single">
        <div className="lp-wrap">
          <h2 className="big">{hc.page.single}</h2>
          <p className="lede">{hc.page.singleSub}</p>
          <SingleServices c={hc} locale={locale} />
          <p style={{ marginTop: 24 }}><Link className="lp-btn line sm" href={`/${locale}/transformation#custom`}>{hc.page.custom} →</Link></p>
        </div>
      </section>
      <HomeHow c={hc} />
    </main>
  );
}
