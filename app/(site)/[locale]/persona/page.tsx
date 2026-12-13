import type { Metadata } from "next";
import Link from "next/link";
import { structureCopy } from "@/config/structure-copy";
import { Levels, Stairs } from "@/ui/site/Structure";
import { PersonaNetwork } from "@/ui/site/PersonaNetwork";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = structureCopy((await params).locale);
  return { title: s.persona.title, description: `${s.persona.sub} ${s.persona.story}`.slice(0, 300) };
}

// "Persona" in the main menu (Javad 2026-12-10), rewritten 2026-12-12 as a full, deliverable service: why now (sourced),
// the two sides (inside: knows; outside: represents), what it brings, how it starts, its rules, the Marketplace (live).
// 2026-12-13 (Javad): Persona is level 5 and paid, never free; the free entry is the check-up + company file.
export default async function PersonaPage({ params }: Props) {
  const { locale } = await params;
  const s = structureCopy(locale);
  const p = s.persona;
  // Persona is the paid fifth level (Javad 2026-12-13): the request starts with the check-up, tagged so the team sees it
  const start = `/${locale}/checkup?from=persona`;
  const market = `/${locale}/persona/marketplace`;
  return (
    <main>
      <section className="lp-hero">
        <div className="lp-wrap grid" style={{ paddingBottom: 72 }}>
          <div>
            <span className="lp-eyebrow">{s.nav.persona}</span>
            <h1>{p.title}</h1>
            <p className="lead" style={{ fontSize: 22, color: "#fff" }}>{p.sub}</p>
            <p className="lead">{p.story}</p>
            <div className="ctas"><Link className="lp-btn or" href={start}>{p.cta} →</Link><Link className="lp-btn ghost" href={market}>{p.cta2}</Link></div>
          </div>
          <Stairs s={s} locale={locale} />
        </div>
      </section>

      <section className="lp-sec">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{p.why.eyebrow}</span>
          <h2 className="big">{p.why.title}</h2>
          <p className="lede">{p.why.sub}</p>
          <div className="lp-why">
            {p.why.items.map((x) => (
              <div key={x.stat} className="lp-card">
                <span className="stat">{x.stat}</span>
                <p>{x.d}</p>
                <span className="src"><a href={x.url} target="_blank" rel="noopener noreferrer">{x.src} ↗</a></span>
              </div>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 18, maxWidth: 820 }}>⇄ {p.why.note}</p>
        </div>
      </section>

      <section className="lp-sec paper">
        <div className="lp-wrap">
          <h2 className="big">{p.sides.title}</h2>
          <div className="lp-sides">
            {[{ cls: "in", ...p.sides.in }, { cls: "out", ...p.sides.out }].map((x) => (
              <div key={x.cls} className={`lp-side ${x.cls}`}>
                <span className="k">{x.k}</span>
                <h3>{x.t}</h3>
                <ul>{x.items.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec">
        <div className="lp-wrap">
          <h2 className="big">{p.benefits.title}</h2>
          <div className="lp-benefits">
            {p.benefits.items.map((b) => (
              <div key={b.t} className="lp-card"><span className="ico" aria-hidden="true">{b.icon}</span><h3>{b.t}</h3><p className="muted" style={{ margin: 0 }}>{b.d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec paper">
        <div className="lp-wrap">
          <h2 className="big">{p.start.title}</h2>
          <ol className="lp-start">
            {p.start.steps.map((x, i) => (
              <li key={x.t}><span className="n">0{i + 1}</span><h3>{x.t}</h3><p>{x.d}</p></li>
            ))}
          </ol>
          <div className="ctas" style={{ marginTop: 28 }}><Link className="lp-btn or" href={start}>{p.cta} →</Link></div>
        </div>
      </section>

      <PersonaNetwork locale={locale} />

      <section className="lp-sec paper">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{p.soon.eyebrow}</span>
          <h2 className="big">{p.soon.title}</h2>
          <p className="lede">{p.soon.sub}</p>
          <div className="lp-sides">
            {p.soon.items.map((x) => (
              <div key={x.t} className="lp-card" style={{ borderStyle: "dashed" }}><h3>{x.t}</h3><p className="muted" style={{ margin: 0 }}>{x.d}</p></div>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 18 }}>✓ {p.soon.note}</p>
        </div>
      </section>

      <section className="lp-sec">
        <div className="lp-wrap">
          <h2 className="big">{p.rules.title}</h2>
          <ul className="lp-rules">{p.rules.items.map((r) => <li key={r}><span aria-hidden="true">✓</span><span>{r}</span></li>)}</ul>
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

      <section className="lp-sec tight">
        <div className="lp-wrap">
          <h2 className="big">{p.notTitle}</h2>
          <ul className="lp-not" style={{ marginTop: 24 }}>{p.not.map((n) => <li key={n}>{n}</li>)}</ul>
          <div className="lp-final" style={{ marginTop: 40 }}>
            <div><h2 style={{ margin: 0 }}>{p.final.title}</h2><p className="muted" style={{ margin: "6px 0 0" }}>{p.final.sub}</p></div>
            <Link className="lp-btn or" href={start}>{p.cta} →</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
