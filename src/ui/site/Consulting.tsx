import Link from "next/link";
import { consultingCopy } from "@/config/consulting-copy";
import "./consulting.css";

/** Consulting & diagnosis strip (Javad 2026-12-18): on the transformation page, after the path; links to /consulting. */
export function ConsultingStrip({ locale }: { locale: string }) {
  const t = consultingCopy(locale);
  return (
    <div className="cn-strip">
      <div>
        <span className="lp-eyebrow">{t.strip.kicker}</span>
        <h2 className="big">{t.strip.title}</h2>
        <p className="lede" style={{ marginBottom: 24 }}>{t.strip.sub}</p>
        <Link className="lp-btn or" href={`/${locale}/consulting`}>{t.strip.cta} →</Link>
      </div>
      <div className="cn-mini">
        {t.offers.items.map((o) => (
          <Link key={o.id} href={`/${locale}/consulting#${o.id}`} className={o.id === "diagnosis" ? "rec" : undefined}>
            <span className="tag">{o.tag}</span>
            <b>{o.name}</b>
            <small>{o.price}</small>
          </Link>
        ))}
      </div>
    </div>
  );
}
