/*
 * The one path (redesign 2026-12-26): free company check → Grow → Run → Independent, with Persona as the thread under
 * all three stages, the network (marketplace, companies, agents) alongside, and levels 0–5 as the ruler.
 * Used on the home page and on /services, so every service is shown in the same place on the same path.
 */
import Link from "next/link";
import type { Door, HomeCopy } from "@/config/home-copy";
import "./home.css";

const href = (locale: string, to: string) => (to.startsWith("#") ? `/${locale}${to}` : `/${locale}${to ? `/${to}` : ""}`);

export function HomePath({ c, locale, showAll = true }: { c: HomeCopy; locale: string; showAll?: boolean }) {
  const p = c.path;
  return (
    <section className="lp-sec lp-hp" id="path">
      <div className="lp-wrap">
        <div className="lp-head-row">
          <div>
            <span className="lp-eyebrow">{p.eyebrow}</span>
            <h2 className="big">{p.title}</h2>
            <p className="lede">{p.sub}</p>
          </div>
          {showAll && <Link className="lp-btn line sm" style={{ marginBottom: 40 }} href={`/${locale}/services`}>{p.all} →</Link>}
        </div>

        <div className="lp-hp-flow">
          <div className="lp-hp-entry">
            <span className="k">{p.entry.k}</span>
            <b>{p.entry.t}</b>
            <p>{p.entry.d}</p>
            <Link className="lp-btn or sm" href={`/${locale}/checkup`}>{p.entry.cta} →</Link>
          </div>

          <ol className="lp-hp-stages">
            {p.stages.map((s) => (
              <li key={s.id} id={s.id} className={`lp-hp-stage ${s.id}`}>
                <div className="top">
                  <span className="n">{s.n}</span>
                  <span className="lv">{s.levels}</span>
                </div>
                <h3>{s.name}</h3>
                <p className="q">{s.q}</p>
                <p className="out">{s.outcome}</p>
                <ul>
                  {s.services.map((x) => (
                    <li key={x.name} className={x.soon ? "soon" : ""}>
                      <Link href={href(locale, x.to)}>{x.name}</Link>
                      {x.start && <span className="tag start">{p.startHere}</span>}
                      {x.soon && <span className="tag">{p.soon}</span>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>

        <div className="lp-hp-spine">
          <span className="k">{p.spine.k}</span>
          <b>{p.spine.t}</b>
          <span className="line" aria-hidden />
          <p>{p.spine.d}</p>
        </div>

        <div className="lp-hp-under">
          <div className="lp-hp-net">
            <span className="k">{p.network.k}</span>
            <b>{p.network.t}</b>
            <p>{p.network.d}</p>
            <Link href={`/${locale}/marketplace`}>{p.network.cta} →</Link>
          </div>
          <div className="lp-hp-ruler">
            <div className="scale" aria-hidden>{[0, 1, 2, 3, 4, 5].map((n) => <span key={n} className={n >= 1 && n <= 2 ? "g" : n >= 3 && n <= 4 ? "r" : n === 5 ? "i" : ""}>{n}</span>)}</div>
            <p>{p.ruler.t}</p>
            <Link href={`/${locale}/transformation#path`}>{p.ruler.cta} →</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function DoorCard({ d, locale, main }: { d: Door; locale: string; main?: boolean }) {
  return (
    <div className={`lp-hd-door ${main ? "main" : ""}`}>
      <span className="k">{d.kicker}</span>
      <h3>{d.title}</h3>
      <p>{d.text}</p>
      <ul>{d.points.map((x) => <li key={x}>{x}</li>)}</ul>
      <a className={`lp-btn ${main ? "or" : "ghost"}`} href={href(locale, d.to)}>{d.cta} →</a>
    </div>
  );
}

/** Two ways in: customer finding (where most companies start) and the whole AI transformation programme. */
export function HomeDoors({ c, locale }: { c: HomeCopy; locale: string }) {
  return (
    <section className="lp-sec dark lp-hd" id="customer-finding">
      <div className="lp-wrap">
        <span className="lp-eyebrow">{c.doors.eyebrow}</span>
        <h2 className="big">{c.doors.title}</h2>
        <p className="lede">{c.doors.sub}</p>
        <div className="lp-hd-grid">
          <DoorCard d={c.doors.a} locale={locale} main />
          <DoorCard d={c.doors.b} locale={locale} />
        </div>
      </div>
    </section>
  );
}

/** Four working principles, stated once on the page instead of repeated trust lines. */
export function HomeHow({ c }: { c: HomeCopy }) {
  return (
    <section className="lp-sec paper lp-hw">
      <div className="lp-wrap">
        <span className="lp-eyebrow">{c.how.eyebrow}</span>
        <h2 className="big">{c.how.title}</h2>
        <div className="lp-hw-grid">
          {c.how.items.map((x, i) => (
            <div key={x.t}>
              <span className="n">{String(i + 1).padStart(2, "0")}</span>
              <b>{x.t}</b>
              <p>{x.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
