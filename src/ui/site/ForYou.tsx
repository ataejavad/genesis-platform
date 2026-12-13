import Link from "next/link";
import { fillIn, type ForYouCopy } from "@/config/foryou-copy";
import type { ForYouCard, VisitorProfile } from "@/server/visitor";
import { ForgetMe, ViewSwitch } from "@/ui/site/Visitor";

/** Under the header on every page once we know the visitor: who it is for, why, and the ways out (see all, change, forget). */
export function ForYouStrip({ p, who, soon, locale, fc, hubHref }: { p: VisitorProfile; who: string; soon: number; locale: string; fc: ForYouCopy; hubHref?: string }) {
  const reasons = [fc.reasons[p.via], ...(p.via !== "ip" && p.country ? [fc.reasons.ip] : [])].join(", ");
  return (
    <div className="lp-wrap small mine-bar lp-fy-strip">
      <span>✦ <b>{fillIn(fc.strip.for, { who })}</b></span>
      {soon > 0 && <Link className="opt" href={hubHref ? `${hubHref}#for-you` : `/${locale}#for-you`}>{fillIn(fc.strip.soon, { n: soon }, locale)} →</Link>}
      <details className="why">
        <summary>{fc.strip.why}</summary>
        <p>{fillIn(fc.strip.whyText, { reasons })}</p>
        <p><a href="/api/v1/visitor" target="_blank" rel="noopener">{fc.strip.myData}</a> · <ForgetMe label={fc.strip.forget} /></p>
      </details>
      <ViewSwitch label={fc.strip.all} to="general" home={`/${locale}`} />
      <Link className="opt" href={`/${locale}/explore`}>{fc.strip.change}</Link>
    </div>
  );
}

const fmt = (d: string, locale: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Ranked cards (deadlines, tenders, news with our take, solutions), each with its reason and source. */
export function ForYouCards({ cards, locale, fc, trade = "" }: { cards: ForYouCard[]; locale: string; fc: ForYouCopy; trade?: string }) {
  return (
    <div className="lp-news lp-fy">
      {cards.map((c) => c.id === "t:alert" ? { ...c, title: fillIn(fc.tenderAlert.title, { trade }), text: fc.tenderAlert.text } : c).map((c) => (
        <article key={c.id} className={`lp-card fy-${c.kind}`}>
          <div className="src">
            <span className="fy-k">{fc.kinds[c.kind]}</span>
            <span>{[c.source, c.date && fmt(c.date, locale)].filter(Boolean).join(" · ")}</span>
          </div>
          <h3>{c.external ? <a href={c.href} target="_blank" rel="noopener nofollow">{c.title}</a> : <Link href={c.href}>{c.title}</Link>}</h3>
          {c.kind !== "news" && <p className="muted small">{c.text}</p>}
          {c.daysLeft !== null && <span className="fy-left">{fillIn(fc.daysLeft, { n: c.daysLeft }, locale)}</span>}
          {c.take && <div className="take"><b>{c.kind === "news" ? "↳" : fc.weDo}</b>{c.take}</div>}
          <div className="fy-why">✦ {fc.why[c.why]}</div>
          {!c.external && <Link className="lp-btn line sm" href={c.href}>{fc.details} →</Link>}
        </article>
      ))}
    </div>
  );
}

/** The visitor chose the general mother site: say so, and offer the way back to their own version. */
export function GeneralStrip({ who, locale, fc }: { who: string; locale: string; fc: ForYouCopy }) {
  return (
    <div className="lp-wrap small mine-bar lp-fy-strip">
      <span>✦ <b>{fc.strip.general}</b></span>
      <ViewSwitch label={fillIn(fc.strip.back, { who })} to="mine" home={`/${locale}`} />
      <Link className="opt" href={`/${locale}/explore`}>{fc.strip.change}</Link>
    </div>
  );
}
