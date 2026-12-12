import Link from "next/link";
import { transformationCopy } from "@/config/transformation-copy";
import { scoutingCopy } from "@/config/scouting-copy";
import "./transformation.css";

/*
 * Digital & AI transformation blocks used outside its own page (Javad 2026-12-12): a band on the home and packages
 * pages, a one-line note under the Persona levels, and a block on every industry × country site whose content comes
 * from that site's research row (pains, official AI-use figure, the trade's first solutions).
 */

export function TransformationBand({ locale }: { locale: string }) {
  const t = transformationCopy(locale);
  return (
    <div className="tf-band">
      <div>
        <span className="lp-eyebrow">{t.band.kicker}</span>
        <h2 className="big">{t.band.title}</h2>
        <p className="lede" style={{ marginBottom: 24 }}>{t.band.sub}</p>
        <Link className="lp-btn or" href={`/${locale}/transformation`}>{t.band.cta} →</Link>
      </div>
      <div className="three">
        {t.outcomes.items.map((x) => <div key={x.k}><b>{x.t}</b><span>{x.d}</span></div>)}
      </div>
    </div>
  );
}

export function TransformationPathNote({ locale }: { locale: string }) {
  const t = transformationCopy(locale);
  return <p className="tf-note">{t.band.pathNote} <Link href={`/${locale}/transformation#path`}>{t.band.cta} →</Link></p>;
}

type HubProps = {
  locale: string;
  trade: string;
  /** official share of firms using AI in this sector (hub research), already formatted */
  aiUse?: string;
  /** where firms of this trade lose time and money (hub research) */
  pains: string[];
  /** the trade's first solutions with their result (catalogue rows for this industry × country) */
  steps: { title: string; outcome: string }[];
  checkup: string;
};

export function TransformationHub({ locale, trade, aiUse, pains, steps, checkup }: HubProps) {
  const t = transformationCopy(locale);
  return (
    <>
      <span className="lp-eyebrow">{t.hub.kicker}</span>
      <h2 className="big">{t.hub.title.replace("{trade}", trade)}</h2>
      <p className="lede">{t.hub.sub}</p>
      <div className={`tf-hub ${pains.length ? "" : "solo"}`}>
        <div>
          {aiUse && <div className="ai"><b className="num">{aiUse}</b><span>{t.hub.aiUse}</span></div>}
          {pains.length > 0 && (
            <>
              <h3>{t.hub.losses}</h3>
              <ul>{pains.slice(0, 4).map((p) => <li key={p}>{p}</li>)}</ul>
            </>
          )}
        </div>
        <div>
          <h3>{t.hub.steps}</h3>
          <ol>
            <li><span className="n">L1</span><div><b>{t.hub.step1}</b></div></li>
            {steps.slice(0, 3).map((x, i) => <li key={x.title}><span className="n">0{i + 2}</span><div><b>{x.title}</b><small>{x.outcome}</small></div></li>)}
          </ol>
          <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="lp-btn or sm" href={checkup}>{t.hero.cta} →</Link>
            <Link className="lp-btn line sm" href={`/${locale}/transformation`}>{t.hub.cta}</Link>
            <Link className="lp-btn line sm" href={`/${locale}/technology-scouting`}>{scoutingCopy(locale).strip.hub}</Link>
          </div>
        </div>
      </div>
    </>
  );
}
