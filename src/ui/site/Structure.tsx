import Link from "next/link";
import { LEVELS, SOLUTION_GROUPS, siteHref, type IndustrySite } from "@/config/site-structure";
import type { StructureCopy } from "@/config/structure-copy";
import { industries, pick, products, factsFor } from "@/mock/site";

// Shared blocks of the public site template (mother site + industry sites): same look everywhere, only content changes.

/** The Persona's levels as a staircase: the picture of "how far your company runs on its own". */
export function Stairs({ s, locale }: { s: StructureCopy; locale: string }) {
  return (
    <div className="lp-stairs" aria-label={s.home.stairs}>
      <div className="t">{s.home.stairs}</div>
      <div className="lp-steps">
        {LEVELS.map((l, i) => (
          <div key={l.id} className={`lp-step ${l.free ? "free" : ""} ${l.later ? "later" : ""}`} style={{ height: `${30 + i * 17.5}%` }}>
            <span className="n">{l.level}</span>
            <b>{pick(l.name, locale)}</b>
          </div>
        ))}
      </div>
      <div className="cap"><span>{s.levels.free}</span><span>{LEVELS.at(-1) && pick(LEVELS.at(-1)!.name, locale)} · {s.levels.later}</span></div>
    </div>
  );
}

/** Packages = autonomy levels, no prices (Javad 2026-12-10). */
export function Levels({ s, locale }: { s: StructureCopy; locale: string }) {
  const checkup = `/${locale}/checkup`;
  return (
    <div className="lp-levels">
      {LEVELS.map((l, i) => (
        <div key={l.id} className={`lp-level ${l.free ? "free" : ""} ${l.later ? "later" : ""}`}>
          <span className="n">{l.level}</span>
          <div className="lp-bar"><i style={{ width: `${(i + 1) * 20}%` }} /></div>
          <h3>{pick(l.name, locale)}</h3>
          <p>{pick(l.desc, locale)}</p>
          {l.free ? <Link className="lp-btn dark sm" href={checkup}>{s.nav.cta}</Link>
            : l.later ? <span className="tag">{s.levels.later}</span>
            : <Link className="lp-btn ghost sm" href={`${checkup}?level=${l.id}`}>{s.levels.talk}</Link>}
        </div>
      ))}
    </div>
  );
}

/** Five outcome groups. With `only`, a group lists just the solutions of one industry × country site. */
export function Groups({ s, locale, only, query = "" }: { s: StructureCopy; locale: string; only?: string[]; query?: string }) {
  return (
    <div className="lp-groups">
      {SOLUTION_GROUPS.map((g, i) => {
        const list = products.filter((p) => g.products.includes(p.slug) && (!only || only.includes(p.slug)));
        return (
          <div key={g.id} className="lp-group" id={`group-${g.id}`}>
            <span className="i">0{i + 1}</span>
            <h3>{pick(g.name, locale)}</h3>
            <p className="pr">{pick(g.promise, locale)}</p>
            <ul>
              {list.map((p) => (
                <li key={p.slug}><Link href={`/${locale}/market/${p.slug}${query}`}><span aria-hidden="true">{p.icon}</span>{pick(p.kind, locale)}</Link></li>
              ))}
              {g.coming.map((c) => (
                <li key={c.en}><span className="soon">{pick(c, locale)}<em className="tag">{s.groups.coming}</em></span></li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** One card per industry × country site; each card shows the same brand bar with only the label chip changing. */
export function SiteCards({ s, locale, sites }: { s: StructureCopy; locale: string; sites: IndustrySite[] }) {
  return (
    <div className="lp-sites">
      {sites.map((x) => {
        const ind = industries.find((i) => i.slug === x.industry);
        const f = ind && factsFor(ind, x.country);
        const body = (
          <>
            <div className="top">
              <span className="logo">L</span>
              <span className="lp-chip">{pick(x.label, locale)}</span>
              <span className={`st ${x.live ? "" : "soon"}`}>{x.live ? s.nav.live : s.nav.soon}</span>
            </div>
            <div className="body">
              <h3>{pick(x.headline, locale)}</h3>
              {f && <div className="meta">{f.pains.map((p) => pick(p, locale)).join(" · ")}</div>}
              {x.live && <span className="go">{pick(x.label, locale)} →</span>}
            </div>
          </>
        );
        return x.live
          ? <Link key={x.industry + x.country} className="lp-site" href={siteHref(locale, x)}>{body}</Link>
          : <div key={x.industry + x.country} className="lp-site soon">{body}</div>;
      })}
    </div>
  );
}
