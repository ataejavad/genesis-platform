import Link from "next/link";
import { getDb } from "@/db";
import { copyFor } from "@/config/site-copy";
import { listIndustrySites } from "@/server/industry-sites";
import { structureCopy } from "@/config/structure-copy";
import { listPublished } from "@/server/content";
import { visitorCountries } from "@/ui/site/country";
import { QuickCheck } from "@/ui/site/QuickCheck";
import { heroVariant } from "@/ui/site/hero-variant";
import { previewTrades } from "@/server/persona-preview";
import { siteContact } from "@/config/site-media";
import { ContactStrip, Groups, HowItWorks, Levels, ResultReport, SiteCards } from "@/ui/site/Structure";
import { companyWide, publicMedia } from "@/server/media";
import { InsightGrid } from "@/ui/site/Insights";
import { futureInsight, hubInsight, pageInsight, postInsight } from "@/ui/site/insight-items";
import { listFuture } from "@/server/future";
import { TransformationBand } from "@/ui/site/Transformation";
import { ScoutingStrip } from "@/ui/site/Scouting";

const brand = process.env.SITE_NAME ?? "Legend Partner";

type Props = { params: Promise<{ locale: string }> };

// Mother site (Javad 2026-12-10): one promise (Persona), the 60-second check in the hero (chat in the corner), three doors, the industry × country sites, five solution groups,
// packages by Persona level (no prices), insights. Same template as every industry site; only content changes.
export default async function LocaleHome({ params }: Props) {
  const { locale } = await params;
  const c = copyFor(locale);
  const s = structureCopy(locale);
  const checkup = `/${locale}/checkup`;

  const sites = await listIndustrySites(getDb(), locale).catch(() => []);
  const live = sites.filter((x) => x.live);
  // The 60-second check answers every trade with research; the live industry sites come first.
  const trades = previewTrades(locale).sort((a, b) => Number(live.some((x) => x.industry === b.industry && x.country === b.country)) - Number(live.some((x) => x.industry === a.industry && x.country === a.country)));
  const contact = siteContact();

  // Mother site = company-wide content only (Javad 2026-12-10); industry news lives on each industry site.
  const pages = (await listPublished(getDb(), locale).catch(() => [])).filter((p) => p.type !== "industry-hub" && p.type !== "future");
  // future research (2026-12-13): the newest piece joins the cards with its research area's picture
  const future = (await listFuture(getDb(), locale).catch(() => [])).slice(0, 1);
  // Insights: the newest posts and guides as picture cards, topped up with the live industry hubs' news (Javad 2026-12-11).
  const posts = (await publicMedia(getDb(), new Date(), 12).catch(() => [])).filter(companyWide).slice(0, 3);
  const latest = [...posts.map((p) => postInsight(p, locale, c)), ...pages.map((p) => pageInsight(p, locale, c)), ...future.map((f) => futureInsight(f, locale, c))].sort((a, b) => b.at - a.at).slice(0, 3);
  const insights = [...latest, ...live.slice(0, Math.max(0, 3 - latest.length)).map((x) => hubInsight(x, locale, c))];

  // Mother site = generic for everyone (Javad 2026-12-13): no industry or country content in any section, whatever the
  // visitor's signals. What we know about a visitor shows in ONE labelled slot (the strip below: "your industry hub → open");
  // the personalised sections live on that industry hub. tests/mother-site-generic.test.ts guards it.
  return (
    <main>
      <section className="lp-hero">
        <div className="lp-wrap grid">
          <div>
            <span className="lp-eyebrow">{s.home.kicker}</span>
            <h1>{s.home.title[0]} <em>{s.home.title[1]}</em></h1>
            <p className="lead">{s.home.lead}</p>
            <QuickCheck locale={locale} q={s.quick} brand={brand} trades={trades} contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} variant={await heroVariant()} />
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
