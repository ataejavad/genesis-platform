import Link from "next/link";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { INDUSTRY_SITES } from "@/config/site-structure";
import { structureCopy } from "@/config/structure-copy";
import { listPublished } from "@/server/content";
import { getHubDoc } from "@/server/hubs";
import { checkupDefsFor } from "@/ui/site/checkup-defs";
import { chatEnabled } from "@/agents/checkup-chat";
import { factsFor, hubKey, industries, liveIndustries, news, pick, tenders } from "@/mock/site";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { Concierge } from "@/ui/site/Concierge";
import { IndustryPicker } from "@/ui/site/SiteNav";
import { Groups, Levels, SiteCards, Stairs } from "@/ui/site/Structure";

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
  const db = getDb();
  const checkup = `/${locale}/checkup`;
  const region = new Intl.DisplayNames([lang], { type: "region" });

  // A known industry (saved choice, or the demo customer ?as=glas-becker) opens with a shortcut to its site.
  const mine = as === "glas-becker" ? liveIndustries[0] : await visitorIndustry();
  const facts = mine && factsFor(mine, as === "glas-becker" ? "DE" : (await visitorCountries(locale)).find((cc) => mine.countries.some((f) => f.country === cc)));
  const myHub = mine && facts ? { ...mine, flag: facts.flag, key: hubKey(mine.slug, facts.country), href: `/${locale}/hub/${mine.slug}/${facts.country.toLowerCase()}` } : undefined;

  const live = INDUSTRY_SITES.filter((x) => x.live);
  const picker = [...new Set(live.map((x) => x.industry))].map((slug) => ({
    industry: slug,
    name: pick(industries.find((i) => i.slug === slug)!.name, locale),
    countries: live.filter((x) => x.industry === slug).map((x) => ({ code: x.country, name: region.of(x.country) ?? x.country })),
  }));

  // Insights: approved industry-site news first (source + our take), then published articles, then sample news.
  const hubNews = (await Promise.all(live.map((x) => getHubDoc(db, locale, x.industry, x.country).catch(() => null))))
    .flatMap((h, i) => (h ? h.doc.news.slice(0, 2).map((n) => ({ ...n, site: pick(live[i].label, locale) })) : []))
    .sort((a, b) => b.date.localeCompare(a.date));
  const pages = (await listPublished(db, locale).catch(() => [])).filter((p) => p.type !== "industry-hub");

  return (
    <main>
      {myHub && (
        <div className="lp-sample" style={{ background: "var(--brand-soft)" }}>
          ✦ {as === "glas-becker" && <>{c.personal.welcome}, Thomas · </>}{c.personal.yourHub}: <b>{myHub.icon} {pick(myHub.name, locale)} {myHub.flag}</b> · <Link href={myHub.href}>{c.hubs.open} →</Link>
          {tenders.filter((t) => t.hub === myHub.key).slice(0, 1).map((t) => <span key={t.title.en}> · 📣 {pick(t.title, locale)}</span>)}
          {news.filter((n) => n.hub === myHub.key).slice(0, 1).map((n) => <span key={n.t.en}> · 📰 {pick(n.t, locale)}</span>)}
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
          <Stairs s={s} locale={locale} />
        </div>
        <div className="lp-wrap">
          <div className="lp-proof" style={{ padding: "40px 0 44px" }}>{s.home.proof.map((p) => <span key={p}>{p}</span>)}</div>
        </div>
      </section>

      <section className="lp-sec">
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

      <section className="lp-sec paper" id="industries">
        <div className="lp-wrap">
          <span className="lp-eyebrow">{s.nav.industry}</span>
          <h2 className="big">{s.home.sitesTitle}</h2>
          <p className="lede">{s.home.sitesSub}</p>
          <SiteCards s={s} locale={locale} sites={INDUSTRY_SITES} />
        </div>
      </section>

      <section className="lp-sec" id="solutions">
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
            {hubNews.slice(0, 3).map((n) => (
              <article key={n.url} className="lp-card">
                <div className="src"><b>{n.site}</b><span>{n.publisher} · {n.date}</span></div>
                <h3><a href={n.url} target="_blank" rel="noopener nofollow">{n.title}</a></h3>
                <div className="take"><b>{s.site.take}</b>{n.takeaway}</div>
              </article>
            ))}
            {pages.slice(0, Math.max(0, 3 - hubNews.length)).map((p) => (
              <article key={p.slug} className="lp-card">
                <h3><Link href={`/${locale}/${p.slug}`}>{p.title}</Link></h3>
                {p.summary && <p className="muted small">{p.summary}</p>}
              </article>
            ))}
            {news.slice(0, Math.max(0, 3 - hubNews.length - pages.length)).map((n) => (
              <article key={n.t.en} className="lp-card">
                <div className="src"><span>{n.src} · {n.date}</span></div>
                <h3>{pick(n.t, locale)}</h3>
                <div className="take"><b>{s.site.take}</b>{pick(n.ai, locale)}</div>
              </article>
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
