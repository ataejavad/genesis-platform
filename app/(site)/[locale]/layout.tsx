import { investorsCopy } from "@/config/investors-copy";
import { siteIndexable } from "@/lib/platform";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, LOCALES } from "@/config/locales";
import { copyFor } from "@/config/site-copy";
import { pick } from "@/mock/site";
import { visitorIndustry } from "@/ui/site/country";
import { liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { CookieBanner, Newsletter, RememberFrom } from "@/ui/site/SiteClient";
import { Analytics } from "@/ui/site/Analytics";
import { analyticsFromEnv } from "@/providers/analytics";
import { LanguageSuggest, LanguageSwitcher } from "@/ui/site/Language";
import { siteHref } from "@/config/site-structure";
import { getDb } from "@/db";
import { listIndustrySites } from "@/server/industry-sites";
import { structureCopy } from "@/config/structure-copy";
import { Drop, SiteChip } from "@/ui/site/SiteNav";
import { CornerChat } from "@/ui/site/CornerChat";
import { futureCopy } from "@/config/future";
import { consultingCopy } from "@/config/consulting-copy";
import { Concierge } from "@/ui/site/Concierge";
import { checkupDefsFor } from "@/ui/site/checkup-defs";
import { chatEnabled } from "@/agents/checkup-chat";
import { forYouCopy, fillIn } from "@/config/foryou-copy";
import { currentVisitor } from "@/ui/site/visitor";
import { ForYouStrip, GeneralStrip } from "@/ui/site/ForYou";
import { ChatNudge, VisitorCapture } from "@/ui/site/Visitor";
import { TalkButtons } from "@/ui/site/QuickCheck";
import { siteContact } from "@/config/site-media";
import { sloganFor } from "@/config/brand";
import "../../ui.css";
import "../../site.css";
import { homeCopy } from "@/config/home-copy";
import "@/ui/site/transformation.css";
import { marketCopy } from "@/config/market-copy";

const siteName = process.env.SITE_NAME ?? "Legend Partner";

export const metadata: Metadata = {
  title: { default: siteName, template: `%s · ${siteName}` },
  openGraph: { images: ["/brand/og-image.png"] },
  // test hosting shows demo data (sample companies, ratings): keep it out of search until SITE_INDEXABLE=1
  ...(siteIndexable() ? {} : { robots: { index: false, follow: false } }),
};

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { lang, dir } = LOCALES[locale];
  const c = copyFor(locale);
  const home = `/${locale}`;
  const mine = await visitorIndustry();
  const s = structureCopy(locale);
  const mk = marketCopy(locale);
  const hc = homeCopy(locale);
  const slogan = sloganFor(locale);
  const contact = siteContact();
  const sites = (await listIndustrySites(getDb(), locale).catch(() => [])).map((x) => ({ ...x, href: siteHref(locale, x), name: x.label }));
  const year = new Date().getFullYear();
  // the personalised site (Javad 2026-12-11): who this visitor is, what we show them, and the ways out
  const v = await currentVisitor(locale);
  const fc = forYouCopy(locale);
  // the visitor's own hub: the one labelled place where their industry shows outside the hubs (Javad 2026-12-13)
  const ind = v.profile.industry ?? mine?.slug;
  const theirs = sites.filter((x) => x.industry === ind).sort((a, b) => Number(b.live) - Number(a.live) || Number(b.country === v.profile.country) - Number(a.country === v.profile.country));
  const myHub = theirs[0];
  const soon = v.fy?.cards.filter((x) => x.kind === "deadline" && x.daysLeft !== null && x.daysLeft <= 90).length ?? 0;
  return (
    <html lang={lang} dir={dir}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800;900&family=Inter:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <LanguageSuggest locale={locale} />
        {/* One header for the mother site and every industry site (doc 00 §9.8): only the chip changes. */}
        <header className="lp-head">
          <div className="lp-wrap bar">
            <Link className="brand" href={home}>
              <span className="logo">L</span>
              <span className="name">{siteName}</span>
            </Link>
            <SiteChip sites={sites.map((x) => ({ key: `${x.industry}-${x.country.toLowerCase()}`, label: x.name }))} />
            <nav className="main" aria-label="main">
              {/* Redesign 2026-12-26: five items. Services follow the one path (free check → Grow → Run → Independent);
                  marketplace and AI transformation sit inside Services; investors moved to the footer. */}
              <Drop className="lp-drop tf-drop" summary={<>{hc.nav.services} ▾</>}>
                <div className="panel">
                  <Link href={`${home}/checkup`}><span>{hc.nav.check}</span></Link>
                  <Link href={`${home}/services#path`}><span>{hc.nav.journey}</span><span className="st">L0–L5</span></Link>
                  <Link href={`${home}/transformation`}><span>{hc.ways.items[0].t}</span></Link>
                  <Link href={`${home}/services#single`}><span>{hc.nav.single}</span></Link>
                  <Link href={`${home}/marketplace`}><span>{mk.eyebrow}</span></Link>
                  <Link className="all" href={`${home}/services`}>{hc.nav.all} →</Link>
                </div>
              </Drop>
              <Drop className="lp-drop" summary={<>{s.nav.industry} ▾</>}>
                <div className="panel">
                  {sites.map((x) => (
                    <Link key={x.href} href={x.href}>
                      <span>{x.name}</span>
                      <span className={`st ${x.live ? "live" : ""}`}>{x.live ? s.nav.live : s.nav.soon}</span>
                    </Link>
                  ))}
                  <Link className="all" href={`${home}#industries`}>{s.nav.allSites} →</Link>
                </div>
              </Drop>
              <Link href={`${home}/persona`}>{s.nav.persona}</Link>
              {/* Insights with its Future research sub-section (Javad 2026-12-13) */}
              <Drop className="lp-drop tf-drop" summary={<>{s.nav.insights} ▾</>}>
                <div className="panel">
                  <Link href={`${home}/media`}><span>{c.media.back}</span></Link>
                  <Link href={`${home}/media/future`}><span>{futureCopy(locale).label}</span><span className="st">2030</span></Link>
                </div>
              </Drop>
              <Link href={`${home}/about`}>{hc.nav.about}</Link>
            </nav>
            <div className="right">
              <LanguageSwitcher locale={locale} />
              <Drop className="lp-drop lp-login" summary={<>{s.nav.login} ▾</>}>
                <div className="panel">
                  <Link href="/portal">{c.nav.login}</Link>
                  <Link href="/partner">{c.nav.partnerLogin}</Link>
                </div>
              </Drop>
              <Link className="lp-btn or sm cta" href={`${home}/checkup`}>{hc.nav.check}</Link>
            </div>
            <Drop className="lp-mobile" summary={<>☰ {s.nav.menu}</>}>
              <div className="sheet">
                <span className="grp">{s.nav.industry}</span>
                {sites.filter((x) => x.live).map((x) => <Link key={x.href} href={x.href}>{x.name}</Link>)}
                <span className="grp">{siteName}</span>
                <Link href={`${home}/services`}>{hc.nav.services}</Link>
                <Link href={`${home}/services#path`}>· {hc.nav.journey}</Link>
                <Link href={`${home}/transformation`}>· {hc.ways.items[0].t}</Link>
                <Link href={`${home}/services#single`}>· {hc.nav.single}</Link>
                <Link href={`${home}/marketplace`}>· {mk.eyebrow}</Link>
                <Link href={`${home}/persona`}>{s.nav.persona}</Link>
                <Link href={`${home}/media`}>{s.nav.insights}</Link>
                <Link href={`${home}/about`}>{hc.nav.about}</Link>
                <span className="grp">{s.nav.login}</span>
                <Link href="/portal">{c.nav.login}</Link>
                <Link href="/partner">{c.nav.partnerLogin}</Link>
                <LanguageSwitcher locale={locale} />
                <Link className="lp-btn or" style={{ marginTop: 16 }} href={`${home}/checkup`}>{hc.nav.check}</Link>
              </div>
            </Drop>
          </div>
          {v.general && v.who && v.profile.industry ? (
            <GeneralStrip who={v.who} locale={locale} fc={fc} />
          ) : v.fy && v.who ? (
            <ForYouStrip p={v.profile} who={v.who} soon={soon} locale={locale} fc={fc} hubHref={myHub?.href} />
          ) : mine && (
            <div className="lp-wrap small mine-bar" style={{ color: "var(--ink-muted)", paddingBottom: 6 }}>
              ✦ {c.nav.myIndustry}: <b>{mine.icon} {pick(mine.name, locale)}</b>{myHub && <> · <Link href={myHub.href}>{c.hubs.open} →</Link></>} · <Link href={`${home}/explore`}>{c.nav.change}</Link>
            </div>
          )}
        </header>
        <div id="main" className="lp">{children}</div>
        <footer className="lp-foot">
          {/* company slogan as the endline of every page, with its descriptor; never under the logo (Javad 2026-12-16) */}
          <div className="lp-wrap lp-slogan">
            <div>
              <p className="line">{slogan.line.split(/(Legend Partner|لجند پارتنر)/).map((part, i) => (i % 2 ? <span key={i} className="nw">{part}</span> : part))}</p>
              <p className="desc">{slogan.descriptor}</p>
            </div>
            <div className="act"><TalkButtons q={s.quick} contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} /></div>
          </div>
          <div className="lp-wrap">
            <div className="news"><Newsletter c={c} locale={locale} brand={siteName} /><RememberFrom /></div>
            <div className="cols">
              <div className="col">
                <div className="brand"><span className="logo">L</span>{siteName}</div>
                <p style={{ maxWidth: 340 }}>{hc.hero.kicker}. {hc.hero.title.join(" ")}</p>
              </div>
              <div className="col">
                <b>{s.nav.industry}</b>
                {sites.filter((x) => x.live).map((x) => <Link key={x.href} href={x.href}>{x.name}</Link>)}
                <Link href={`${home}/explore`}>{c.nav.explore}</Link>
              </div>
              <div className="col">
                <b>{hc.nav.services}</b>
                <Link href={`${home}/checkup`}>{hc.nav.check}</Link>
                <Link href={`${home}/services#path`}>{hc.nav.journey}</Link>
                <Link href={`${home}/transformation`}>{hc.ways.items[0].t}</Link>
                <Link href={`${home}/services#single`}>{hc.nav.single}</Link>
                <Link href={`${home}/consulting`}>{consultingCopy(locale).hero.kicker}</Link>
                <Link href={`${home}/persona`}>{s.nav.persona}</Link>
                <Link href={`${home}/services`}>{hc.nav.all}</Link>
              </div>
              <div className="col">
                <b>{c.footer.company}</b>
                <Link href={`${home}/about`}>{c.about.title}</Link>
                <Link href={`${home}/media`}>{s.nav.insights}</Link>
                <Link href={`${home}/media/future`}>{futureCopy(locale).label}</Link>
                <Link href={`${home}/partners`}>{c.nav.partners}</Link>
                <Link href={`${home}/investors`}>{investorsCopy(locale).meta.nav}</Link>
                <Link href="/portal">{c.nav.login}</Link>
                <Link href="/partner">{c.nav.partnerLogin}</Link>
                <Link href={`${home}/signup`}>{c.nav.signup}</Link>
              </div>
              <div className="col">
                <b>{c.footer.forAgents}</b>
                <a href="/llms.txt" className="ltr">llms.txt</a>
                <a href="/api/v1/catalog" className="ltr">/api/v1/catalog</a>
                <a href="/sitemap.xml" className="ltr">sitemap.xml</a>
              </div>
            </div>
            <div className="legal">
              <span>© {year} {siteName} · {c.footer.rights}</span>
              <Link href={`${home}/legal`}>{c.footer.legal}</Link>
              <span>🎁 {c.footer.referral}</span>
            </div>
          </div>
        </footer>
        <CornerChat label={s.quick.corner} title={s.quick.cornerTitle} close={s.quick.close} nudge={v.fy && v.who && !v.general ? <ChatNudge text={fillIn(fc.nudge, { who: v.who, n: Math.min(v.fy.cards.length, 3) }, locale)} /> : undefined}>
          <Concierge locale={locale} c={c} brand={siteName} checkups={await checkupDefsFor(locale)} visitorIndustry={v.profile.industry ?? mine?.slug} llm={chatEnabled()} industries={liveOf(await getCatalog()).map((i) => ({ slug: i.slug, icon: i.icon, name: i.name, keywords: i.keywords }))} />
        </CornerChat>
        <CookieBanner c={c} />
        <Analytics cfg={analyticsFromEnv()} />
        <VisitorCapture locale={locale} />
      </body>
    </html>
  );
}
