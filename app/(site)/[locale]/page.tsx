import { whiteLabelProducts } from "@/ui/site/white-label";
import Link from "next/link";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { siteHref } from "@/config/site-structure";
import { listIndustrySites } from "@/server/industry-sites";
import { structureCopy } from "@/config/structure-copy";
import { listPublished } from "@/server/content";
import { pick } from "@/mock/site";
import { factsFor, hubKey, liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { previewTrades } from "@/server/persona-preview";
import { siteContact } from "@/config/site-media";
import { ContactStrip, Groups, Levels, SiteCards } from "@/ui/site/Structure";
import { currentVisitor } from "@/ui/site/visitor";
import { forYouCopy, fillIn } from "@/config/foryou-copy";
import { ForYouCards } from "@/ui/site/ForYou";
import { companyWide, publicMedia } from "@/server/media";
import { InsightGrid } from "@/ui/site/Insights";
import { futureInsight, hubInsight, newsInsight, pageInsight, postInsight } from "@/ui/site/insight-items";
import { listFuture } from "@/server/future";
import { TransformationBand } from "@/ui/site/Transformation";
import { ScoutingStrip } from "@/ui/site/Scouting";
import { MarketBand } from "@/ui/market/MarketBand";
import { heroCopy } from "@/config/hero-copy";
import { CustomerFinding } from "@/ui/site/BuyerPreview";
import { FrontDesk } from "@/ui/site/FrontDesk";

const brand = process.env.SITE_NAME ?? "Legend Partner";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ as?: string; all?: string; k?: string; q?: string; utm_term?: string }> };

// Mother site (Javad 2026-12-10): one promise (Persona), the 60-second check in the hero (chat in the corner), three doors, the industry × country sites, five solution groups,
// packages by Persona level (no prices), insights. Same template as every industry site; only content changes.
export default async function LocaleHome({ params, searchParams }: Props) {
  const { locale } = await params;
  // Demo of logged-in personalisation (doc 15 §6و): ?as=glas-becker shows the site as that customer sees it.
  const sp = await searchParams;
  const { as } = sp;
  const c = copyFor(locale);
  const s = structureCopy(locale);
  const checkup = `/${locale}/checkup`;

  // A known industry (saved choice, or the demo customer ?as=glas-becker) opens with a shortcut to its site.
  const liveIndustries = liveOf(await getCatalog());
  const mine = as === "glas-becker" ? liveIndustries[0] : await visitorIndustry();
  const facts = mine?.countries.length ? factsFor(mine, (await visitorCountries(locale)).find((cc) => mine.countries.some((f) => f.country === cc))) : undefined;
  const myHub = mine && facts ? { ...mine, flag: facts.flag, key: hubKey(mine.slug, facts.country), href: `/${locale}/hub/${mine.slug}/${facts.country.toLowerCase()}` } : undefined;

  const sites = await listIndustrySites(getDb(), locale).catch(() => []);
  const live = sites.filter((x) => x.live);
  // The 60-second check answers every trade with research; the live industry sites come first.
  const trades = previewTrades(locale).sort((a, b) => Number(live.some((x) => x.industry === b.industry && x.country === b.country)) - Number(live.some((x) => x.industry === a.industry && x.country === a.country)));
  const contact = siteContact();
  const h = heroCopy(locale);
  const countries = await visitorCountries(locale);

  // Mother site = company-wide content only (Javad 2026-12-10); industry news lives on each industry site.
  const pages = (await listPublished(getDb(), locale).catch(() => [])).filter((p) => p.type !== "industry-hub" && p.type !== "future");
  // future research (2026-12-13): the newest piece joins the cards with its research area's picture
  const future = (await listFuture(getDb(), locale).catch(() => [])).slice(0, 1);
  // Insights: the newest posts and guides as picture cards, topped up with the live industry hubs' news (Javad 2026-12-11).
  // the general home shows company-wide posts only; a trade's posts belong to its hub (Javad 2026-12-13)
  const posts = (await publicMedia(getDb(), new Date(), 12).catch(() => [])).filter(companyWide).slice(0, 3);
  const latest = [...posts.map((p) => postInsight(p, locale, c)), ...pages.map((p) => pageInsight(p, locale, c)), ...future.map((f) => futureInsight(f, locale, c))].sort((a, b) => b.at - a.at).slice(0, 3);
  const insights = [...latest, ...live.slice(0, Math.max(0, 3 - latest.length)).map((x) => hubInsight(x, locale, c))];

  // Personalised home (Javad 2026-12-11): once we know the visitor's trade, every section shows only what fits them.
  const v = await currentVisitor(locale, sp);
  // "View the general site" (Javad 2026-12-13): the visitor can always switch to the general home and back (header strip).
  if (!v.general && v.fy && v.trade && v.who && v.profile.industry) {
    return <PersonalHome locale={locale} v={{ ...v, fy: v.fy, trade: v.trade, who: v.who, industry: v.profile.industry }} sites={sites} trades={trades} countries={countries} />;
  }

  return (
    <main>
      {myHub && !v.general && (
        <div className="lp-sample" style={{ background: "var(--brand-soft)" }}>
          ✦ {as === "glas-becker" && <>{c.personal.welcome}, Thomas · </>}{c.personal.yourHub}: <b>{myHub.icon} {pick(myHub.name, locale)} {myHub.flag}</b> · <Link href={myHub.href}>{c.hubs.open} →</Link>
        </div>
      )}

      {/* First screen (Javad 2026-12-26, third version): headline + ONE chat box (demand, supply, find buyers, company check) */}
      <section className="lp-hero lp-hero-fd">
        <div className="lp-wrap grid">
          <div>
            <span className="lp-eyebrow">{h.hero.kicker}</span>
            <h1 className="lp-fd-h1">{h.hero.title[0]} <em>{h.hero.title[1]}</em></h1>
            <p className="lead">{h.hero.lead}</p>
            <ul className="lp-fd-trust">{h.trust.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <FrontDesk locale={locale} h={h} q={s.quick} brand={brand} contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} where={whereName(locale, countries[0])} country={countries[0] ?? "IT"} trades={trades} initial={mine && !v.general ? trades.find((t) => t.industry === mine.slug) : undefined} />
        </div>
        <div className="lp-wrap lp-hero-trust">
          <ContactStrip s={s} proof={s.home.proof.slice(1)} />
        </div>
      </section>

      {/* Second screen: Persona, the company's digital twin */}
      <PersonaBand s={s} locale={locale} />

      {/* Then the first service: customer finding (its button opens "find buyers" in the chat above) */}
      <CustomerFinding h={h} />

      {/* Marketplace (Javad 2026-12-26): its own section on the home page, live demand and supply + the company's agent */}
      <MarketBand locale={locale} />


      {/* Digital & AI transformation (Javad 2026-12-12): a basic service with its own section */}
      <section className="lp-sec" id="transformation" style={{ borderTop: "1px solid var(--line)" }}>
        <div className="lp-wrap">
          <TransformationBand locale={locale} />
        </div>
      </section>

      {/* Technology Scouting & Integration (Javad 2026-12-12): the ongoing part of the transformation */}
      <section className="lp-sec dark" id="technology-scouting">
        <div className="lp-wrap">
          <ScoutingStrip locale={locale} />
        </div>
      </section>

      <section className="lp-sec paper">
        <div className="lp-wrap">
          <h2 className="big">{s.home.doorsTitle}</h2>
          <div className="lp-doors" style={{ marginTop: 32 }}>
            {s.home.doors.map((d, i) => (
              <div key={d.k} className={`lp-door ${i === 2 ? "hl" : ""}`}>
                <span className="num">0{i + 1}</span>
                <span className="k">{d.k}</span>
                <h3>{d.t}</h3>
                <p>{d.d}</p>
                <Link className={`lp-btn sm ${i === 2 ? "or" : "line"}`} style={{ alignSelf: "flex-start" }} href={d.href === "checkup" ? checkup : `#${d.href}`}>{d.cta} →</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec" id="industries">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.industry}</span>
          <h2 className="big">{s.home.sitesTitle}</h2>
          <p className="lede">{s.home.sitesSub}</p>
          <SiteCards s={s} locale={locale} sites={sites} countries={await visitorCountries(locale)} />
        </div>
      </section>

      <section className="lp-sec paper" id="solutions">
        <div className="lp-wrap">
          <div className="lp-head-row">
            <div>
              <span className="lp-eyebrow">{s.nav.solutions}</span>
              <h2 className="big">{s.home.groupsTitle}</h2>
              <p className="lede">{s.home.groupsSub}</p>
            </div>
            <Link className="lp-btn line sm" style={{ marginBottom: 40 }} href={`/${locale}/market`}>{s.groups.explore} →</Link>
          </div>
          <Groups s={s} locale={locale} extra={await whiteLabelProducts()} />
        </div>
      </section>

      <section className="lp-sec dark" id="packages">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.packages}</span>
          <h2 className="big">{s.home.levelsTitle}</h2>
          <p className="lede">{s.home.levelsSub}</p>
          <Levels s={s} locale={locale} />
          <p className="small" style={{ color: "var(--ink-muted)", marginTop: 18 }}>{s.packages.priceNote}</p>
        </div>
      </section>

      <section className="lp-sec" id="insights">
        <div className="lp-wrap">
          <div className="lp-head-row">
            <div>
              <span className="lp-eyebrow">{s.nav.insights}</span>
              <h2 className="big">{s.home.insightsTitle}</h2>
              <p className="lede">{s.home.insightsSub}</p>
            </div>
            <Link className="lp-btn line sm" style={{ marginBottom: 40 }} href={`/${locale}/media`}>{c.media.back} →</Link>
          </div>
          <InsightGrid items={insights} locale={locale} />
        </div>
      </section>


      <section className="lp-wrap" style={{ paddingTop: 88 }}>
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

type Known = Awaited<ReturnType<typeof currentVisitor>>;
type PersonalProps = {
  locale: string;
  v: Known & { fy: NonNullable<Known["fy"]>; trade: string; who: string; industry: string };
  sites: Awaited<ReturnType<typeof listIndustrySites>>;
  trades: ReturnType<typeof previewTrades>;
  countries: string[];
};

/** The same template as the general home, with every section filled from the visitor's trade, company and needs. */
function PersonalHome({ locale, v, sites, trades, countries }: PersonalProps) {
  const s = structureCopy(locale);
  const h = heroCopy(locale);
  const fc = forYouCopy(locale);
  const p = v.profile;
  const contact = siteContact();
  const doc = v.fy.doc;
  const cc = doc?.country ?? p.country ?? "IT";
  const q = `?industry=${v.industry}&country=${cc.toLowerCase()}`;
  const checkup = `/${locale}/checkup${q}&from=foryou-band`;
  const mySites = sites.filter((x) => x.industry === v.industry);
  const known = p.company && v.fy.findings.length
    ? { company: { name: p.company.name, vat: p.company.vat ?? ("none" as const) }, trade: v.trade, country: cc, focus: p.focus ?? ("deadlines" as const), findings: v.fy.findings }
    : null;
  // each section its own kind, no card twice: picked = deadlines + tenders, solutions = services, insights = news
  const news = v.fy.cards.filter((c) => c.kind === "news").slice(0, 3);
  const allServices = v.fy.cards.filter((c) => c.kind === "service");
  const services = allServices.slice(0, Math.max(3, Math.min(6, Math.floor(allServices.length / 3) * 3)));
  const pool = [...v.fy.cards.filter((c) => c.kind === "deadline" || c.kind === "tender"), ...v.fy.cards.filter((c) => c.kind === "news" && !news.includes(c))];
  // full rows of three only (design QA)
  const picked = pool.slice(0, Math.max(3, Math.min(6, Math.floor(pool.length / 3) * 3)));
  return (
    <main>
      <section className="lp-hero lp-hero-fd">
        <div className="lp-wrap grid">
          <div>
            <span className="lp-eyebrow">{known ? fillIn(fc.check.kicker, { company: p.company!.name }) : `${v.trade} · ${new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" }).of(cc) ?? cc}`}</span>
            <h1 className="lp-fd-h1">{h.hero.title[0]} <em>{h.hero.title[1]}</em></h1>
            <p className="lead">{h.hero.lead}</p>
            <ul className="lp-fd-trust">{h.trust.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
          <FrontDesk locale={locale} h={h} q={s.quick} brand={brand} contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} where={whereName(locale, cc)} country={cc} trades={trades} initial={{ industry: v.industry, country: cc }} known={known} fy={fc.check} />
        </div>
        <div className="lp-wrap lp-hero-trust">
          <ContactStrip s={s} proof={s.home.proof.slice(1)} />
        </div>
      </section>

      <PersonaBand s={s} locale={locale} tagline={doc?.tagline} />
      <CustomerFinding h={h} />
      <MarketBand locale={locale} />

      <section className="lp-sec paper" id="for-you">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{fc.picked.kicker}</span>
          <h2 className="big">{fillIn(fc.picked.title, { who: v.who })}</h2>
          <p className="lede">{fc.picked.sub}</p>
          <ForYouCards cards={picked} locale={locale} fc={fc} trade={v.trade} />
        </div>
      </section>

      <section className="lp-sec" id="industries">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{fc.mySite.kicker}</span>
          <h2 className="big">{fillIn(fc.mySite.title, { trade: v.trade, country: new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" }).of(cc) ?? cc })}</h2>
          <p className="lede">{fillIn(fc.mySite.sub, { trade: v.trade })}</p>
          {mySites.length > 0 && <SiteCards s={s} locale={locale} sites={mySites} countries={countries} limit={1} list={false} />}
          <p style={{ marginTop: 16 }}><Link href={`/${locale}?all=1#industries`}>{fc.mySite.other} →</Link></p>
        </div>
      </section>

      <section className="lp-sec paper" id="solutions">
        <div className="lp-wrap">
          <div className="lp-head-row">
            <div>
              <span className="lp-eyebrow">{s.nav.solutions}</span>
              <h2 className="big">{fillIn(fc.solutions.title, { trade: v.trade })}</h2>
              <p className="lede">{fc.solutions.sub}</p>
            </div>
            <Link className="lp-btn line sm" style={{ marginBottom: 40 }} href={`/${locale}/market`}>{fc.solutions.all} →</Link>
          </div>
          <ForYouCards cards={services} locale={locale} fc={fc} trade={v.trade} />
        </div>
      </section>

      <section className="lp-sec dark" id="packages">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.packages}</span>
          <h2 className="big">{fillIn(fc.levels, { trade: v.trade })}</h2>
          <p className="lede">{s.home.levelsSub}</p>
          <Levels s={s} locale={locale} />
          <p className="small" style={{ color: "var(--ink-muted)", marginTop: 18 }}>{s.packages.priceNote}</p>
        </div>
      </section>

      <section className="lp-sec" id="insights">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.insights}</span>
          <h2 className="big">{fillIn(fc.news.title, { trade: v.trade })}</h2>
          <p className="lede">{fc.news.sub}</p>
          {news.length
            ? <InsightGrid locale={locale} items={news.map((n, i) => { const it = newsInsight({ url: n.href, publisher: n.source ?? "", date: n.date ?? "", title: n.title, takeaway: n.take ?? "" }, v.industry, locale, copyFor(locale), s.site.take, i); return { ...it, meta: [it.meta, `✦ ${fc.why[n.why]}`].filter(Boolean).join(" · ") }; })} />
            : <p className="muted">{fc.news.empty}</p>}
        </div>
      </section>

      <section className="lp-wrap" style={{ paddingTop: 88 }}>
        <div className="lp-band">
          <div>
            <h2>{fillIn(fc.band.title, { who: v.who })}</h2>
            <p>{fc.band.sub}</p>
          </div>
          <Link className="lp-btn dark" href={checkup}>{fc.band.cta} →</Link>
        </div>
      </section>
    </main>
  );
}

/** The visitor's country in the page language, as the default answer to "where should buyers be?" (Persian page: none). */
function whereName(locale: string, country?: string) {
  if (!country || country === "IR") return "";
  return new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" }).of(country) ?? "";
}

/**
 * Second screen (Javad 2026-12-26): Persona, the company's digital twin, with the three steps from company file to
 * monthly result and the two ways in (free start, learn more).
 */
function PersonaBand({ s, locale, tagline }: { s: ReturnType<typeof structureCopy>; locale: string; tagline?: string }) {
  return (
    <section className="lp-sec dark lp-persona-band" id="persona">
      <div className="lp-wrap lp-persona-grid">
        <div>
          <span className="lp-eyebrow">{s.home.kicker}</span>
          <h2 className="big">{s.home.title[0]} <em>{s.home.title[1]}</em></h2>
          <p className="lede">{tagline ?? s.home.lead}</p>
          <div className="ctas">
            <Link className="lp-btn or" href={`/${locale}/persona/start`}>{s.persona.cta} →</Link>
            <Link className="lp-btn ghost" href={`/${locale}/persona`}>{s.persona.title}</Link>
          </div>
        </div>
        <div>
          <b className="lp-persona-how">{s.home.how.title}</b>
          <ol className="lp-pb-steps">{s.home.how.steps.map((x, i) => <li key={x.t}><span className="n">{i + 1}</span><div><b>{x.t}</b><span>{x.d}</span></div></li>)}</ol>
        </div>
      </div>
    </section>
  );
}
