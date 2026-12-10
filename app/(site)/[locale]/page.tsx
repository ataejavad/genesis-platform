import Link from "next/link";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { siteHref } from "@/config/site-structure";
import { listIndustrySites } from "@/server/industry-sites";
import { structureCopy } from "@/config/structure-copy";
import { listPublished } from "@/server/content";
import { checkupDefsFor } from "@/ui/site/checkup-defs";
import { chatEnabled } from "@/agents/checkup-chat";
import { factsFor, hubKey, liveIndustries, pick } from "@/mock/site";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { Concierge } from "@/ui/site/Concierge";
import { IndustryPicker } from "@/ui/site/SiteNav";
import { ContactStrip, Groups, HowItWorks, Levels, ResultReport, SiteCards } from "@/ui/site/Structure";

const brand = process.env.SITE_NAME ?? "Legend Partner";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ as?: string }> };

// Mother site (Javad 2026-12-10): one promise (Persona), three doors, the industry × country sites, five solution groups,
// packages by Persona level (no prices), insights. Same template as every industry site; only content changes.
export default async function LocaleHome({ params, searchParams }: Props) {
  const { locale } = await params;
  // Demo of logged-in personalisation (doc 15 §6و): ?as=glas-becker shows the site as that customer sees it.
  const { as } = await searchParams;
  const c = copyFor(locale);
  const s = structureCopy(locale);
  const lang = locale.slice(0, 2);
  const checkup = `/${locale}/checkup`;
  const region = new Intl.DisplayNames([lang], { type: "region" });

  // A known industry (saved choice, or the demo customer ?as=glas-becker) opens with a shortcut to its site.
  const mine = as === "glas-becker" ? liveIndustries[0] : await visitorIndustry();
  const facts = mine && factsFor(mine, as === "glas-becker" ? "DE" : (await visitorCountries(locale)).find((cc) => mine.countries.some((f) => f.country === cc)));
  const myHub = mine && facts ? { ...mine, flag: facts.flag, key: hubKey(mine.slug, facts.country), href: `/${locale}/hub/${mine.slug}/${facts.country.toLowerCase()}` } : undefined;

  const sites = await listIndustrySites(getDb(), locale).catch(() => []);
  const live = sites.filter((x) => x.live);
  const picker = [...new Set(live.map((x) => x.industry))].map((slug) => ({
    industry: slug,
    name: live.find((x) => x.industry === slug)!.label.split(" · ")[0],
    countries: live.filter((x) => x.industry === slug).map((x) => ({ code: x.country, name: region.of(x.country) ?? x.country })),
  }));

  // Mother site = company-wide content only (Javad 2026-12-10); industry news lives on each industry site.
  const pages = (await listPublished(getDb(), locale).catch(() => [])).filter((p) => p.type !== "industry-hub");

  return (
    <main>
      {myHub && (
        <div className="lp-sample" style={{ background: "var(--brand-soft)" }}>
          ✦ {as === "glas-becker" && <>{c.personal.welcome}, Thomas · </>}{c.personal.yourHub}: <b>{myHub.icon} {pick(myHub.name, locale)} {myHub.flag}</b> · <Link href={myHub.href}>{c.hubs.open} →</Link>
        </div>
      )}

      <section className="lp-hero">
        <div className="lp-wrap grid">
          <div>
            <span className="lp-eyebrow">{s.home.kicker}</span>
            <h1>{s.home.title[0]} <em>{s.home.title[1]}</em></h1>
            <p className="lead">{s.home.lead}</p>
            <div className="ctas">
              <Link className="lp-btn or" href={checkup}>{s.nav.cta} →</Link>
              <a className="lp-btn ghost" href="#ask">{s.site.talk}</a>
            </div>
            <IndustryPicker locale={locale} sites={picker} copy={s.home.picker} />
          </div>
          <ResultReport s={s} />
        </div>
        <div className="lp-wrap lp-hero-trust">
          <ContactStrip s={s} proof={s.home.proof.slice(1)} />
        </div>
      </section>

      <section className="lp-sec" id="how">
        <div className="lp-wrap">
          <HowItWorks s={s} locale={locale} />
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
          <SiteCards s={s} locale={locale} sites={sites} />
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
          <Groups s={s} locale={locale} />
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
            <Link className="lp-btn line sm" style={{ marginBottom: 40 }} href={`/${locale}/media`}>{s.groups.explore} →</Link>
          </div>
          <div className="lp-news">
            {pages.slice(0, 3).map((p) => (
              <article key={p.slug} className="lp-card">
                <h3><Link href={`/${locale}/${p.slug}`}>{p.title}</Link></h3>
                {p.summary && <p className="muted small">{p.summary}</p>}
              </article>
            ))}
            {live.slice(0, Math.max(0, 3 - pages.length)).map((x) => (
              <Link key={x.industry + x.country} className="lp-card" style={{ color: "var(--fg)", textDecoration: "none" }} href={`${siteHref(locale, x)}#news`}>
                <div className="src"><b>{x.label}</b></div>
                <h3>{s.site.newsTitle}</h3>
                <p className="muted small" style={{ margin: 0 }}>{s.site.newsSub}</p>
                <span className="take"><b>{x.label}</b>{s.groups.explore} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec paper" id="ask">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.site.talk}</span>
          <h2 className="big">{s.home.chatTitle}</h2>
          <p className="lede">{s.home.chatSub}</p>
          <Concierge locale={locale} c={c} brand={brand} checkups={checkupDefsFor(locale)} visitorIndustry={mine?.slug} llm={chatEnabled()} />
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
