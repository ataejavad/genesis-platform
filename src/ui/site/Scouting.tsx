import Link from "next/link";
import { scoutingCopy } from "@/config/scouting-copy";
import "./scouting.css";

/** Technology Scouting & Integration strip (Javad 2026-12-12): home page, transformation page; links to its own page. */
export function ScoutingStrip({ locale }: { locale: string }) {
  const t = scoutingCopy(locale);
  return (
    <div className="sc-strip">
      <div>
        <span className="lp-eyebrow">{t.strip.kicker}</span>
        <h2 className="big">{t.strip.title}</h2>
        <p className="lede" style={{ marginBottom: 24 }}>{t.strip.sub}</p>
        <Link className="lp-btn or" href={`/${locale}/technology-scouting`}>{t.strip.cta} →</Link>
      </div>
      <div className="sc-steps">
        {t.cycle.steps.map((x, i) => <div key={x.t}><span className="sn">0{i + 1}</span><b>{x.t}</b></div>)}
      </div>
    </div>
  );
}
