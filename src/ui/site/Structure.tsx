import Link from "next/link";
import { mediaFor, siteContact, type Media } from "@/config/site-media";
import { LEVELS, SOLUTION_GROUPS, siteHref, type SiteRow } from "@/config/site-structure";
import type { StructureCopy } from "@/config/structure-copy";
import { pick, products } from "@/mock/site";
import { SolutionIcon } from "./Icon";
import { MediaFrame } from "./Media";

// Shared blocks of the public site template (mother site + industry sites): same look everywhere, only content changes.

/** The levels as a staircase, free check-up (L1) to Persona (L5): the picture of "how far your company runs on its own". */
export function Stairs({ s, locale }: { s: StructureCopy; locale: string }) {
  return (
    <div className="lp-stairs" aria-label={s.home.stairs}>
      <div className="t">{s.home.stairs}</div>
      <div className="lp-steps">
        {LEVELS.map((l, i) => (
          <div key={l.id} className={`lp-step ${l.free ? "free" : ""} ${l.later ? "later" : ""}`} style={{ height: `${30 + i * 17.5}%` }}>
            <span className="n">{l.level}</span>
            <b>{pick(l.short ?? l.name, locale)}</b>
          </div>
        ))}
      </div>
      <div className="cap"><span>{s.levels.free}</span><span>{LEVELS.at(-1) && pick(LEVELS.at(-1)!.name, locale)}</span></div>
    </div>
  );
}

/**
 * Hero picture of the mother site (design audit 2026-12-10): what a customer actually gets, the one-page monthly result
 * report, instead of an abstract diagram. Always labelled as an example; never presented as a real customer.
 */
export function ResultReport({ s }: { s: StructureCopy }) {
  const r = s.home.report;
  return (
    <div className="lp-report" role="img" aria-label={`${r.title} (${r.tag}). ${r.kpis.map((k) => `${k.v} ${k.l}`).join(", ")}.`}>
      <div className="hd"><b>{r.title}</b><span>{r.tag}</span></div>
      <div className="kp">
        {r.kpis.map((k, i) => <div key={k.l} className={i === 0 ? "o" : ""}><b className="num">{k.v}</b><span>{k.l}</span></div>)}
      </div>
      <ul>{r.rows.map((x) => <li key={x.t}><span>{x.t}</span><em>{x.s}</em></li>)}</ul>
      <div className="lv">{r.level}{LEVELS.map((l, i) => <i key={l.id} className={i < 2 ? "on" : ""} />)}<span>L2</span></div>
      <p className="note">{r.note}</p>
    </div>
  );
}

/** Trust under the hero: the fixed contact (photo + name once given, the symbol until then) next to the promises. */
export function ContactStrip({ s, proof }: { s: StructureCopy; proof: string[] }) {
  const who = siteContact();
  return (
    <div className="lp-contact">
      <div className="who">
        {who.photo
          // eslint-disable-next-line @next/next/no-img-element -- one small portrait
          ? <img src={who.photo} alt={who.name ?? s.home.contact.title} width={48} height={48} loading="lazy" />
          : <span className="av" aria-hidden="true" />}
        <div><b>{who.name ? `${who.name} · ${s.home.contact.title}` : s.home.contact.title}</b><span>{s.home.contact.sub}</span></div>
      </div>
      <div className="lp-proof">{proof.map((p) => <span key={p}>{p}</span>)}</div>
    </div>
  );
}

/** "How it works": one picture or short video that explains the message, with the three steps beside it. */
export function HowItWorks({ s, locale, media }: { s: StructureCopy; locale: string; media?: Media }) {
  const h = s.home.how;
  return (
    <div className="lp-how">
      <MediaFrame media={media ?? mediaFor("home.how")} locale={locale} />
      <div>
        <span className="lp-eyebrow">{h.kicker}</span>
        <h2 className="big">{h.title}</h2>
        <p className="lede">{h.sub}</p>
        <ol className="lp-steps-list">{h.steps.map((x, i) => <li key={x.t}><span className="n">{i + 1}</span><div><b>{x.t}</b><span>{x.d}</span></div></li>)}</ol>
      </div>
    </div>
  );
}

/** Packages = autonomy levels, no prices (Javad 2026-12-10). L1 = free check-up, L5 = Persona (paid; Javad 2026-12-13). */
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
                <li key={p.slug}><Link href={`/${locale}/market/${p.slug}${query}`}><span className="ic"><SolutionIcon slug={p.slug} /></span>{pick(p.kind, locale)}</Link></li>
              ))}
              {/* live services with their own page; an industry site lists only its own catalogue products */}
              {!only && (g.links ?? []).map((x) => (
                <li key={x.path}><Link href={`/${locale}/${x.path}`}><span className="ic"><SolutionIcon slug={x.icon} /></span>{pick(x.name, locale)}</Link></li>
              ))}
            </ul>
            {/* planned results: one quiet line, not a row of "coming" boxes (design audit 2026-12-10) */}
            {g.coming.length > 0 && <p className="next"><b>{s.groups.next}:</b> {g.coming.map((c) => pick(c, locale)).join(" · ")}</p>}
          </div>
        );
      })}
    </div>
  );
}

/** Trade name of a site row ("Impianti · Italia" → "Impianti"). */
const tradeOf = (x: SiteRow) => x.label.split(" · ")[0];

/**
 * Industry cards (Javad 2026-12-10): one card per industry, named by the industry only. The country is not on the card:
 * it comes from the visitor (saved choice → site language → IP), and the card opens that industry's site in it, or in the
 * first country where the industry is live. "All industries" lists every industry with its countries to pick another one.
 */
export function SiteCards({ s, locale, sites, countries = [], limit = 6, list = true }: { s: StructureCopy; locale: string; sites: SiteRow[]; countries?: string[]; limit?: number; list?: boolean }) {
  const region = new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" });
  const rank = (cc: string) => { const i = countries.indexOf(cc); return i < 0 ? 99 : i; };
  const byIndustry = [...new Set(sites.map((x) => x.industry))].map((industry) => {
    const rows = sites.filter((x) => x.industry === industry).sort((a, b) => Number(b.live) - Number(a.live) || rank(a.country) - rank(b.country));
    // the visitor's country if the industry is live there, otherwise its first live country, otherwise the planned one
    const pick = rows.find((x) => x.live && rank(x.country) < 99) ?? rows[0];
    return { industry, pick, rows, live: rows.some((x) => x.live) };
  }).sort((a, b) => Number(b.live) - Number(a.live));

  const card = ({ industry, pick: x, live }: (typeof byIndustry)[number]) => {
    const body = (
      <>
        <div className="cover"><MediaFrame media={mediaFor("industry.cover", industry)} locale={locale} /></div>
        <div className="body">
          <div className="row-top"><h3>{tradeOf(x)}</h3><span className={`st ${live ? "" : "soon"}`}>{live ? s.nav.live : s.nav.soon}</span></div>
          <p className="hl">{x.headline}</p>
          {x.pains && x.pains.length > 0 && <div className="meta">{x.pains.join(" · ")}</div>}
          {live && <span className="go">{s.home.industryOpen} →</span>}
        </div>
      </>
    );
    return live
      ? <Link key={industry} className="lp-site" href={siteHref(locale, x)}>{body}</Link>
      : <div key={industry} className="lp-site soon">{body}</div>;
  };

  return (
    <>
      <div className="lp-sites">{byIndustry.slice(0, limit).map(card)}</div>
      {list && <details className="lp-all">
        <summary>{s.home.allIndustries} ({byIndustry.length})</summary>
        <ul>
          {byIndustry.map(({ industry, rows }) => (
            <li key={industry}>
              <b>{tradeOf(rows[0])}</b>
              <span className="cc">
                {rows.map((x) => x.live
                  ? <Link key={x.country} className="lp-cc" href={siteHref(locale, x)}>{region.of(x.country) ?? x.country}</Link>
                  : <span key={x.country} className="lp-cc soon">{region.of(x.country) ?? x.country} · {s.nav.soon}</span>)}
              </span>
            </li>
          ))}
        </ul>
        <Link className="more" href={`/${locale}/explore`}>{s.home.notListed} →</Link>
      </details>}
    </>
  );
}
