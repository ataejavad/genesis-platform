import type { Metadata } from "next";
import { investorsCopy } from "@/config/investors-copy";
import { getDb } from "@/db";
import { products } from "@/mock/site";
import { listIndustrySites } from "@/server/industry-sites";
import { investorMetrics } from "@/server/investors";
import { InvestorInterest } from "@/ui/site/InvestorInterest";
import "@/ui/site/custom.css";
import "@/ui/site/transformation.css";
import "@/ui/site/investors.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const c = investorsCopy(locale);
  return { title: c.meta.title, description: c.meta.description, alternates: { canonical: `/${locale}/investors` }, openGraph: { title: c.meta.title, description: c.meta.description } };
}

const fmt = (n: number, locale: string) => new Intl.NumberFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[locale.slice(0, 2)] ?? "en-GB").format(n);

/*
 * Investors & strategic partners, phase A (Javad 2026-12-17/18): information + register interest, no offer of
 * securities (src/server/investors.ts). Main menu dropdown since Javad asked for it (2026-12-18) + footer link.
 * Numbers are live and real; a traction number shows only once it passes its first milestone.
 */
export default async function InvestorsPage({ params }: Props) {
  const { locale } = await params;
  const c = investorsCopy(locale);
  const db = getDb();
  const hubs = (await listIndustrySites(db, locale).catch(() => [])).filter((s) => s.live).length;
  const metrics = await investorMetrics(db, { hubs, solutions: products.length }).catch(() => []);
  const paying = metrics.find((m) => m.id === "paying")?.value ?? 0;
  // roadmap: "built" is done; we stand at the first gate not reached yet (G1 3, G2 20 paying; G3 opens after G2)
  const here = paying >= 20 ? 3 : paying >= 3 ? 2 : 1;
  const brand = process.env.SITE_NAME ?? "Legend Partner";
  return (
    <main className="iv">
      <section className="lp-hero">
        <div className="lp-wrap iv-hero">
          <span className="lp-eyebrow">{c.hero.kicker}</span>
          <h1>{c.hero.title[0]} <em>{c.hero.title[1]}</em></h1>
          <p className="lead">{c.hero.lead}</p>
          <div className="ctas">
            <a className="lp-btn or" href="#ways">{c.hero.cta} →</a>
            <a className="lp-btn ghost" href="#how">{c.menu.how}</a>
          </div>
          <dl className="iv-facts">{c.hero.facts.map((f) => <div key={f.k}><dt>{f.k}</dt><dd>{f.v}</dd></div>)}</dl>
        </div>
      </section>

      <section className="lp-sec" id="why">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{c.why.kicker}</span>
          <h2 className="big">{c.why.title}</h2>
          <div className="tf-terms">
            {c.why.items.map((x, i) => (
              <article key={x.t}>
                <span className="n">0{i + 1}</span>
                <h3>{x.t}</h3>
                <p>{x.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec paper" id="model">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{c.model.kicker}</span>
          <h2 className="big">{c.model.title}</h2>
          <p className="lede">{c.model.sub}</p>
          <ol className="iv-flow">
            {c.model.steps.map((s) => (
              <li key={s.k}><span className="n">{s.k}</span><h3>{s.t}</h3><p>{s.d}</p></li>
            ))}
          </ol>
          <div className="iv-revenue"><b>{c.model.revenue.title}:</b><ul>{c.model.revenue.items.map((r) => <li key={r}>{r}</li>)}</ul></div>
        </div>
      </section>

      <section className="lp-sec dark" id="numbers">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{c.numbers.kicker}</span>
          <h2 className="big">{c.numbers.title}</h2>
          <p className="lede">{c.numbers.sub}</p>
          <div className="iv-kpis">
            {metrics.map((m) => <div key={m.id}><b className="num">{fmt(m.value, locale)}</b><span>{c.numbers.labels[m.id]}</span></div>)}
          </div>
          <p className="iv-note">{c.numbers.note}</p>
        </div>
      </section>

      <section className="lp-sec" id="roadmap">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{c.roadmap.kicker}</span>
          <h2 className="big">{c.roadmap.title}</h2>
          <ol className="iv-road">
            {c.roadmap.items.map((r, i) => (
              <li key={r.k} className={i < here ? "done" : i === here ? "here" : ""}>
                <span className="k">{r.k}</span>
                {i === here && <span className="tag">{c.roadmap.now}</span>}
                <h3>{r.t}</h3>
                <p>{r.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-sec paper" id="vision">
        <div className="lp-wrap iv-two">
          <div>
            <span className="lp-eyebrow">{c.vision.kicker}</span>
            <h2 className="big">{c.vision.title}</h2>
            <p className="lede">{c.vision.body}</p>
            <p className="more">{c.vision.more}</p>
          </div>
          <div>
            <span className="lp-eyebrow">{c.team.kicker}</span>
            <h2 className="big">{c.team.title}</h2>
            <p className="lede">{c.team.body}</p>
            <ul className="iv-points">{c.team.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="lp-sec" id="how">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{c.how.kicker}</span>
          <h2 className="big">{c.how.title}</h2>
          <p className="lede">{c.how.sub}</p>
          <ol className="iv-flow">
            {c.how.steps.map((x, i) => (
              <li key={x.t}><span className="n">0{i + 1}</span><h3>{x.t}</h3><p>{x.d}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-sec dark" id="ways">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{c.ways.kicker}</span>
          <h2 className="big">{c.ways.title}</h2>
          <p className="lede">{c.ways.sub}</p>
          <InvestorInterest locale={locale} c={c} brand={brand} />
        </div>
      </section>

      <section className="lp-sec" id="legal" style={{ paddingBlock: 40 }}>
        <div className="lp-wrap">
          <p className="iv-legal"><b>{c.legal.title}</b>{c.legal.body}</p>
        </div>
      </section>
    </main>
  );
}
