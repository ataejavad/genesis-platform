import Link from "next/link";
import type { SiteCopy } from "@/config/site-copy";
import { packageSize, type SiteRow } from "@/config/site-structure";
import type { StructureCopy } from "@/config/structure-copy";
import { companies, hubKey, news as sampleNews, pick, posts, productsFor, tenders } from "@/mock/site";
import type { CountryFacts } from "@/lib/catalog";
import type { HubDoc } from "@/server/hubs";
import { HubHook } from "./HubHook";
import { Newsletter } from "./SiteClient";
import { approvedMedia, mediaFor, siteContact } from "@/config/site-media";
import { QuickCheck } from "./QuickCheck";
import type { HeroVariant } from "./hero-variant";
import { previewTrades } from "@/server/persona-preview";
import { SolutionIcon } from "./Icon";
import { InsightGrid } from "@/ui/site/Insights";
import { newsInsight } from "@/ui/site/insight-items";
import { MediaFrame } from "./Media";
import { Groups } from "./Structure";
import type { PersonaPreview } from "@/server/persona-preview";
import type { ForYouCard } from "@/server/visitor";
import { fillIn, forYouCopy } from "@/config/foryou-copy";
import { ForYouCards } from "./ForYou";
import { TransformationHub } from "./Transformation";
import { transformationCopy } from "@/config/transformation-copy";

type Props = {
  locale: string;
  /** home-hero A/B variant (src/ui/site/hero-variant.ts) */
  hero?: HeroVariant;
  site: SiteRow;
  /** sample facts from the prototype catalogue; a site built only from research has none */
  facts?: CountryFacts;
  /** the approved hub-builder page (real research with sources); null until the first approval */
  doc: HubDoc | null;
  s: StructureCopy;
  c: SiteCopy;
  brand: string;
  now?: Date;
  /** a visitor of this trade we know (Javad 2026-12-11): their findings in the hero and a "picked for you" row first */
  personal?: { who: string; cards: ForYouCard[]; known: PersonaPreview | null } | null;
};

/**
 * One industry × country site (Javad 2026-12-10). Same template for every trade and country: the package first, then the
 * five solution groups, incentives & deadlines, tenders, news with our take, community. Only content changes (doc 00 §9.8).
 */
export function IndustrySite({ locale, site, facts, doc, s, c, brand, now = new Date(), personal, hero }: Props) {
  const fc = forYouCopy(locale);
  const lang = locale.slice(0, 2);
  const cc = site.country;
  const slug = site.industry;
  const key = hubKey(slug, cc);
  const trade = site.label.split(" · ")[0];
  const q = `?industry=${slug}&country=${cc.toLowerCase()}`;
  const checkup = `/${locale}/checkup${q}&from=hub`;
  const contact = siteContact();
  // a planned site without research has nothing to show yet: it keeps the plain check-up button
  const canCheck = previewTrades(locale).some((t) => t.industry === slug && t.country === cc);
  const list = productsFor(slug, cc);
  const pack = list.slice(0, packageSize);
  const date = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang, { month: "short", year: "numeric", timeZone: "UTC" });
  const daysTo = (d: string) => Math.ceil((new Date(`${d}T00:00:00Z`).getTime() - now.getTime()) / 86_400_000);
  const deadlines = doc?.deadlines ?? [];
  const news = doc?.news ?? [];
  const sample = sampleNews.filter((n) => n.hub === key);
  const openTenders = tenders.filter((t) => t.hub === key);
  const dir = companies.filter((co) => co.hub === key);
  const memberPosts = posts.filter((p) => p.hub === key && p.status === "published");
  // numbers: the approved page's official statistics first, the prototype facts otherwise
  const n = (x: number, d = 0) => x.toLocaleString(lang, { maximumFractionDigits: d });
  const docStat = (k: HubDoc["stats"][number]["key"]) => doc?.stats.find((x) => x.key === k);
  const firms = docStat("firms"), turnover = docStat("turnover"), employment = docStat("employment"), aiUse = docStat("aiUse");
  const stats = [
    { v: firms ? n(firms.value) : facts && n(facts.stats.companies), l: s.site.stats.firms },
    { v: turnover ? `€${n(turnover.value / 1000, 1)}bn` : facts?.stats.marketSize, l: s.site.stats.turnover },
    { v: employment ? n(employment.value) : facts?.stats.employees, l: s.site.stats.employment },
    { v: aiUse ? `${n(aiUse.value, 1)}%` : facts?.stats.aiAdoption, l: s.site.stats.aiUse },
  ].filter((x) => x.v);
  const statSource = firms ? `${firms.source} · ${firms.period}` : facts && `${facts.sources.stats} · ${facts.sources.updated}`;

  return (
    <main>
      {!site.live && <div className="lp-sample">{s.site.sample}</div>}
      <nav className="lp-sub" aria-label={site.label}>
        <div className="lp-wrap in">
          {(["package", "solutions", "deadlines", "tenders", "news", "community"] as const).map((id) => (
            <a key={id} href={`#${id}`}>{s.site.sub[id]}</a>
          )).flatMap((a, i) => (i === 0 ? [a, <a key="transformation" href="#transformation">{transformationCopy(locale).nav}</a>] : [a]))}
        </div>
      </nav>

      <section className="lp-hero" id="package">
        <div className="lp-wrap grid">
          <div>
            <span className="lp-eyebrow">{site.label}</span>
            <h1>{site.headline}</h1>
            <p className="lead">{doc?.tagline ?? (facts && pick(facts.overview, locale))}</p>
            {/* The 60-second check for this trade (same block as the mother site; only the trade is fixed). */}
            {canCheck ? (
              <QuickCheck locale={locale} q={s.quick} brand={brand} trades={[{ industry: slug, country: cc, label: site.label }]} initial={{ industry: slug, country: cc }} fixed contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} known={personal?.known} fy={fc.check} variant={hero} />
            ) : (
              <div className="ctas"><Link className="lp-btn or" href={checkup}>{s.site.checkup} →</Link></div>
            )}
            <div className="lp-proof">{s.home.proof.slice(0, 3).map((p) => <span key={p}>{p}</span>)}</div>
          </div>
          {pack.length > 0 && (
            <div className="lp-pack">
              <div className="k">{s.site.packKicker}</div>
              <h3>{s.site.packTitle.replace("{industry}", trade)}</h3>
              <p>{s.site.packLead}</p>
              <ul>
                {pack.map((p) => (
                  <li key={p.slug}>
                    <span className="ico" aria-hidden="true"><SolutionIcon slug={p.slug} /></span>
                    <div><b>{pick(p.kind, locale)}</b><span>{pick(p.outcome, locale)}</span></div>
                  </li>
                ))}
              </ul>
              <Link className="lp-btn or block" href={`/${locale}/checkup${q}&from=package`}>{s.site.packCta} →</Link>
              <div className="or-note">{s.site.packOr}</div>
            </div>
          )}
        </div>
        <div className="lp-wrap lp-hero-foot">
          <div className="lp-stats">
            {stats.map((x) => <div key={x.l}><b className="num">{x.v}</b><span>{x.l}</span></div>)}
          </div>
          {statSource && <div className="lp-src">{s.site.source}: {statSource}</div>}
        </div>
      </section>

      {personal && personal.cards.length > 0 && (
        <section className="lp-sec" id="for-you">
          <div className="lp-wrap">
            <span className="lp-eyebrow">{fc.picked.kicker}</span>
            <h2 className="big">{fillIn(fc.picked.title, { who: personal.who })}</h2>
            <p className="lede">{fc.picked.sub}</p>
            <ForYouCards cards={personal.cards} locale={locale} fc={fc} trade={trade} />
          </div>
        </section>
      )}

      <section className="lp-sec paper" id="how">
        <div className="lp-wrap lp-how">
          <MediaFrame media={mediaFor("industry.story", slug, approvedMedia(doc?.media))} locale={locale} />
          <div>
            <span className="lp-eyebrow">{s.site.story.kicker}</span>
            <h2 className="big">{s.site.story.title}</h2>
            <p className="lede">{s.site.story.sub}</p>
            <ol className="lp-steps-list">
              {s.home.how.steps.map((x, i) => <li key={x.t}><span className="n">{i + 1}</span><div><b>{x.t}</b><span>{x.d}</span></div></li>)}
            </ol>
          </div>
        </div>
      </section>

      {/* Digital & AI transformation for this trade (Javad 2026-12-12): pains, AI-use figure and first steps all come from this site's rows */}
      <section className="lp-sec" id="transformation">
        <div className="lp-wrap">
          <TransformationHub
            locale={locale}
            trade={trade}
            aiUse={aiUse ? `${n(aiUse.value, 1)}%` : facts?.stats.aiAdoption}
            pains={doc?.pains.length ? doc.pains.map((p) => p.text) : (facts?.pains ?? []).map((p) => pick(p, locale))}
            steps={(doc?.solutions.length ? doc.solutions.map((x) => ({ title: x.title, outcome: x.outcome })) : list.map((p) => ({ title: pick(p.kind, locale), outcome: pick(p.outcome, locale) })))}
            checkup={`/${locale}/checkup${q}&from=transformation`}
          />
        </div>
      </section>

      <section className="lp-sec" id="solutions" style={{ borderTop: "1px solid var(--line)" }}>
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.site.sub.solutions}</span>
          <h2 className="big">{s.site.groupsTitle}</h2>
          <p className="lede">{s.site.groupsSub}</p>
          <Groups s={s} locale={locale} only={list.map((p) => p.slug)} query={q} />
        </div>
      </section>

      <section className="lp-sec paper" id="deadlines">
        <div className="lp-wrap lp-two">
          <div>
            <span className="lp-eyebrow">{s.site.sub.deadlines}</span>
            <h2 className="big">{s.site.deadlinesTitle}</h2>
            <p className="lede" style={{ marginBottom: 24 }}>{s.site.deadlinesSub}</p>
            <ul className="lp-dl">
              {deadlines.map((d) => (
                <li key={d.id}>
                  <div className="dt">{d.date ? date(d.date) : "—"}{d.date && daysTo(d.date) > 0 && <small>{daysTo(d.date)} d</small>}</div>
                  <div>
                    <b>{d.title}</b>
                    <p>{d.what}</p>
                    <div className="we"><b>{s.site.weDo}</b>{d.offer}</div>
                    <div className="s">{s.site.source}: {d.sources.map((x, i) => <span key={x.url}>{i > 0 && " · "}<a href={x.url} target="_blank" rel="noopener nofollow">{x.name}</a></span>)}</div>
                  </div>
                </li>
              ))}
              {!deadlines.length && facts && (
                <li><div className="dt">{facts.sources.lawUpdated.slice(0, 4)}</div><div><b>{pick(facts.law, locale)}</b><div className="s">{s.site.source}: {facts.sources.law}</div></div></li>
              )}
            </ul>
          </div>
          <div id="tenders">
            <div className="lp-tender">
              <span className="lp-eyebrow">{s.site.sub.tenders}</span>
              <h2>{s.site.tendersTitle}</h2>
              <p>{s.site.tendersSub}</p>
              {openTenders.length ? (
                <table><tbody>{openTenders.map((x) => <tr key={x.title.en}><td>{pick(x.title, locale)}</td><td className="num" style={{ textAlign: "end" }}>{x.value}<br /><span className="small">{x.deadline}</span></td></tr>)}</tbody></table>
              ) : <p className="small">{s.site.tendersEmpty}</p>}
              <Link className="lp-btn or block" href={`/${locale}/tools${q}#tenders`}>{s.site.tendersCta} →</Link>
            </div>
            {doc && (
              <div style={{ marginTop: 24 }}>
                <HubHook
                  hook={doc.hook}
                  deadlines={doc.deadlines.map(({ id, tags, date: d, title, offer }) => ({ id, tags, date: d, title, offer }))}
                  copy={c.hub.hook}
                  brand={brand}
                  locale={locale}
                  industry={doc.industry}
                  country={doc.country}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="lp-sec" id="news">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.site.sub.news}</span>
          <h2 className="big">{s.site.newsTitle}</h2>
          <p className="lede">{s.site.newsSub}</p>
          {news.length > 0 && <InsightGrid locale={locale} items={news.slice(0, 6).map((n, i) => newsInsight(n, slug, locale, c, s.site.take, i))} />}
          {!news.length && sample.length > 0 && <InsightGrid locale={locale} items={sample.map((n, i) => ({ ...newsInsight({ url: `#news-${i}`, publisher: n.src, date: n.date, title: pick(n.t, locale), takeaway: pick(n.ai, locale) }, slug, locale, c, s.site.take, i), external: false, href: "", cta: "" }))} />}
          {!news.length && !sample.length && <p className="muted">{s.site.newsEmpty}</p>}
        </div>
      </section>

      <section className="lp-sec paper" id="community">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.site.sub.community}</span>
          <h2 className="big">{s.site.communityTitle}</h2>
          <p className="lede">{s.site.communitySub}</p>
          <div className="lp-comm">
            <div className="lp-card">
              <h3>{s.site.directory}</h3>
              {dir.length ? dir.map((co) => <Link key={co.slug} href={`/${locale}/company/${co.slug}`}>{co.name} <span className="muted small">· {co.city}</span></Link>) : <p className="muted small" style={{ margin: 0 }}>{s.site.communityEmpty}</p>}
            </div>
            <div className="lp-card">
              <h3>{s.site.posts}</h3>
              {memberPosts.length ? memberPosts.map((p) => <div key={p.t.en}><b className="small">{pick(p.t, locale)}</b><div className="muted small">{p.by} · {p.date}</div></div>) : <p className="muted small" style={{ margin: 0 }}>{s.site.communityEmpty}</p>}
            </div>
            <div>
              <Newsletter c={c} hub={trade} locale={locale} industry={slug} country={cc} brand={brand} />
            </div>
          </div>
        </div>
      </section>

      <section className="lp-sec tight">
        <div className="lp-wrap lp-trust">
          {s.site.trust.map((t) => <div key={t.t}><b>{t.t}</b><span>{t.d}</span></div>)}
        </div>
      </section>

      <section className="lp-wrap" style={{ paddingTop: 40 }}>
        <div className="lp-band">
          <div>
            <h2>{s.home.band.title}</h2>
            <p>{s.home.band.sub}</p>
          </div>
          <Link className="lp-btn dark" href={checkup}>{s.home.band.cta} →</Link>
        </div>
      </section>
    </main>
  );
}
