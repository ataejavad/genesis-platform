import type { Metadata } from "next";
import Link from "next/link";
import { structureCopy } from "@/config/structure-copy";
import { mediaFor } from "@/config/site-media";
import { HowItWorks, Levels, Stairs } from "@/ui/site/Structure";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { PersonaNetwork } from "@/ui/site/PersonaNetwork";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = structureCopy((await params).locale);
  return { title: s.persona.title, description: s.persona.sub };
}

// "Persona" in the main menu: the one core message (Javad 2026-12-10), always with its descriptor.
export default async function PersonaPage({ params }: Props) {
  const { locale } = await params;
  const s = structureCopy(locale);
  const checkup = `/${locale}/checkup`;
  const [countries, industry] = await Promise.all([visitorCountries(locale), visitorIndustry().catch(() => undefined)]);
  return (
    <main>
      <section className="lp-hero">
        <div className="lp-wrap grid" style={{ paddingBottom: 72 }}>
          <div>
            <span className="lp-eyebrow">{s.nav.persona}</span>
            <h1>{s.persona.title}</h1>
            <p className="lead" style={{ fontSize: 22, color: "#fff" }}>{s.persona.sub}</p>
            <p className="lead">{s.persona.story}</p>
            <div className="ctas"><Link className="lp-btn or" href={checkup}>{s.persona.cta} →</Link></div>
          </div>
          <Stairs s={s} locale={locale} />
        </div>
      </section>
      <section className="lp-sec">
        <div className="lp-wrap">
          <div className="lp-blocks">
            {s.persona.blocks.map((b, i) => (
              <div key={b.t} className="lp-card"><span className="n">0{i + 1}</span><h3>{b.t}</h3><p className="muted" style={{ margin: 0 }}>{b.d}</p></div>
            ))}
          </div>
        </div>
      </section>
      <section className="lp-sec paper">
        <div className="lp-wrap">
          <HowItWorks s={s} locale={locale} media={mediaFor("persona.how")} />
        </div>
      </section>
      <section className="lp-sec dark">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.packages}</span>
          <h2 className="big">{s.home.levelsTitle}</h2>
          <p className="lede">{s.home.levelsSub}</p>
          <Levels s={s} locale={locale} />
        </div>
      </section>
      <PersonaNetwork locale={locale} country={countries[0] ?? "IT"} industry={industry?.slug ?? null} brand={process.env.SITE_NAME ?? "Legend Partner"} />
      <section className="lp-sec tight">
        <div className="lp-wrap">
          <h2 className="big">{s.persona.notTitle}</h2>
          <ul className="lp-not" style={{ marginTop: 24 }}>{s.persona.not.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      </section>
    </main>
  );
}
