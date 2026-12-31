/*
 * The journey L0–L5 (Javad 2026-12-26): the backbone of the home page and of /services. Persona is the thread that runs
 * through every level; each level shows how much of the work is automated, the owner's role, what the company reaches,
 * what Persona gains and which services help there. Level names, shares and roles come from src/config/path.ts and the
 * rest from src/config/home-copy.ts, so the levels can change in one place.
 */
import Link from "next/link";
import type { HomeCopy } from "@/config/home-copy";
import { PATH } from "@/config/path";
import { pick } from "@/mock/site";
import "./home.css";

const href = (locale: string, to: string) => (to.startsWith("#") ? `/${locale}${to}` : `/${locale}/${to}`);

export function Journey({ c, locale, showAll = true }: { c: HomeCopy; locale: string; showAll?: boolean }) {
  const j = c.journey;
  return (
    <section className="lp-sec lp-jr" id="path">
      <div className="lp-wrap">
        <div className="lp-head-row">
          <div>
            <span className="lp-eyebrow">{j.eyebrow}</span>
            <h2 className="big">{j.title}</h2>
            <p className="lede">{j.sub}</p>
          </div>
          {showAll && <Link className="lp-btn line sm" style={{ marginBottom: 40 }} href={`/${locale}/services`}>{c.nav.all} →</Link>}
        </div>

        <div className="lp-jr-spine-label"><span className="dot" />{j.spine}</div>
        <ol className="lp-jr-list">
          {PATH.map((p, i) => {
            const x = j.levels[i];
            if (!x) return null;
            return (
              <li key={p.id} id={p.level.toLowerCase()} className={`lp-jr-lv ${p.recommended ? "rec" : ""} ${p.id === "persona" ? "top" : ""}`}>
                <span className="bead" aria-hidden>{p.level}</span>
                <div className="head">
                  <div className="nm">
                    <h3>{pick(p.name, locale)}</h3>
                    {p.free && <span className="tag">{j.free}</span>}
                    {p.recommended && <span className="tag rec">{j.recommended}</span>}
                  </div>
                  <div className="bar" aria-hidden><span style={{ width: `${Math.max(p.bar, 2)}%` }} /></div>
                  <span className="share">{p.share} {j.automated}</span>
                  <span className="val"><i>{j.value}</i>{x.value}</span>
                </div>
                <div className="reach">
                  <p>{x.reach}</p>
                  <dl className="strands">
                    <dt>{j.processes}</dt><dd>{pick(p.processes, locale)}</dd>
                    <dt>{j.data}</dt><dd>{pick(p.connected, locale)}</dd>
                    <dt>{j.role}</dt><dd>{pick(p.owner, locale)}</dd>
                  </dl>
                </div>
                <div className="svc">
                  <span className="k">{j.helps}</span>
                  <ul>
                    {x.services.map((s) => (
                      <li key={s.name} className={s.soon ? "soon" : ""}>
                        <Link href={href(locale, s.to)}>{s.name}</Link>
                        {s.start && <span className="tag start">{j.start}</span>}
                        {s.soon && <span className="tag">{j.soon}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pers">
                  <span className="k">{j.persona}</span>
                  <p>{x.persona}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <p className="lp-jr-modes">{j.modes}</p>
        <div className="lp-jr-end">
          <p>{j.end}</p>
          <Link className="lp-btn or" href={`/${locale}/checkup`}>{j.cta} →</Link>
        </div>
      </div>
    </section>
  );
}

/** After the vision: the three ways to work with us (whole path, one level, single service). */
export function Ways({ c, locale }: { c: HomeCopy; locale: string }) {
  return (
    <section className="lp-sec dark lp-ways" id="ways">
      <div className="lp-wrap">
        <span className="lp-eyebrow">{c.ways.eyebrow}</span>
        <h2 className="big">{c.ways.title}</h2>
        <p className="lede">{c.ways.sub}</p>
        <div className="lp-ways-grid">
          {c.ways.items.map((w, i) => (
            <div key={w.t} className={`lp-way ${i === 0 ? "main" : ""}`}>
              <span className="k">{String(i + 1).padStart(2, "0")} · {w.k}</span>
              <h3>{w.t}</h3>
              <p>{w.d}</p>
              <Link className={`lp-btn ${i === 0 ? "or" : "ghost"}`} href={href(locale, w.to)}>{w.cta} →</Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Four working principles, stated once on the page. */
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

/** Every single service, each with its level, for /services. */
export function SingleServices({ c, locale }: { c: HomeCopy; locale: string }) {
  return (
    <div className="lp-single">
      {c.single.map((s) => (
        <Link key={s.name} className="lp-single-row" href={href(locale, s.to)}>
          <span className="lv">{s.lv}</span>
          <b>{s.name}</b>
          <span className="d">{s.d}</span>
          <span className="a" aria-hidden>→</span>
        </Link>
      ))}
    </div>
  );
}
