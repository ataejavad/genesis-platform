import type { Metadata } from "next";
import Link from "next/link";
import { copyFor } from "@/config/site-copy";
import { mediaFor } from "@/config/site-media";
import { structureCopy } from "@/config/structure-copy";
import { pick } from "@/mock/site";
import type { Industry, Sector } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { MediaFrame } from "@/ui/site/Media";
import { ActionButton } from "@/ui/site/SiteClient";

export const metadata: Metadata = { title: "Explore industries" };

// Explore (doc 15 §6ه.2): the whole NACE tree for visitors who want to browse, as cards in the same style as the
// industry cards of the mother site (Javad 2026-12-10). A live industry opens its site in the visitor's country
// (/hub/<industry> picks it); a planned one says "Coming"; any other can be requested (we open industries by demand).
export default async function Explore({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const c = copyFor(locale);
  const s = structureCopy(locale);
  // the full NACE Rev. 2.1 tree and our industries, both rows in the database (src/server/catalog.ts)
  const { industries, sectors } = await getCatalog();
  type Sub = Sector["subs"][number];
  const match = (sub: Sub, sector: Sector) =>
    !q || [sub.nace, sub.name.en, sub.name.fa, sub.name.it ?? "", sub.name.de ?? "", sector.name.en, sector.name.fa, sector.name.it ?? "", sector.name.de ?? ""].some((x) => x.toLowerCase().includes(q));
  const shown = sectors.map((x) => ({ ...x, subs: x.subs.filter((sub) => match(sub, x)) })).filter((x) => x.subs.length);
  const total = shown.reduce((n, x) => n + x.subs.length, 0);
  const card = (sub: Sub, ind: Industry | undefined) => {
    const body = (
      <>
        <div className="cover"><MediaFrame media={mediaFor("industry.cover", ind?.slug)} locale={locale} /></div>
        <div className="body">
          <div className="row-top">
            <h3>{pick(sub.name, locale)}</h3>
            {ind && <span className={`st ${ind.live ? "" : "soon"}`}>{ind.live ? s.nav.live : s.nav.soon}</span>}
          </div>
          <div className="meta ltr">NACE {sub.nace}</div>
          {ind?.live
            ? <span className="go">{s.home.industryOpen} →</span>
            : ind ? <span className="meta">{c.explore.soon}</span>
            : <div style={{ marginTop: "auto" }}><ActionButton className="lp-btn line sm" label={c.explore.request} done={c.explore.requested} /></div>}
        </div>
      </>
    );
    return ind?.live
      ? <Link key={sub.nace} className="lp-site" href={`/${locale}/hub/${ind.slug}`}>{body}</Link>
      : <div key={sub.nace} className={`lp-site ${ind ? "soon" : "open"}`}>{body}</div>;
  };
  return (
    <main>
      <section className="lp-sec paper tight">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.industry}</span>
          <h1 className="lp-page-title">{c.explore.title}</h1>
          <p className="lede">{c.explore.sub}</p>
          <form className="lp-search" role="search">
            <label className="sr-only" htmlFor="explore-q">{c.explore.search}</label>
            <input id="explore-q" name="q" defaultValue={q} placeholder={c.explore.search} />
            <button className="lp-btn or" type="submit">{c.explore.search.split(" ")[0]}</button>
          </form>
        </div>
      </section>
      <section className="lp-sec" style={{ paddingTop: 48 }}>
        <div className="lp-wrap">
          {shown.length === 0 && <p className="lede">{c.explore.none} <Link href={`/${locale}/checkup`}>{c.nav.checkup}</Link></p>}
          {shown.map((sector) => {
            const find = (sub: Sub) => industries.find((i) => i.slug === sub.industry);
            // a search shows every match as a card; the full tree shows our industries as cards and the rest as a list
            const cards = q && total <= 60 ? sector.subs : sector.subs.filter((sub) => sub.industry);
            const rest = sector.subs.filter((sub) => !cards.includes(sub));
            return (
              <div key={sector.code} className="lp-sector">
                <h2><span className="code">{sector.code}</span>{pick(sector.name, locale)}</h2>
                {cards.length > 0 && <div className="lp-sites">{cards.map((sub) => card(sub, find(sub)))}</div>}
                {rest.length > 0 && (
                  <details className="lp-classes" open={Boolean(q)}>
                    <summary>{rest.length} · NACE {sector.code}</summary>
                    <ul>
                      {rest.map((sub) => (
                        <li key={sub.nace}><span className="ltr code">{sub.nace}</span><span className="nm">{pick(sub.name, locale)}</span><ActionButton className="lp-btn line sm" label={c.explore.request} done={c.explore.requested} /></li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
