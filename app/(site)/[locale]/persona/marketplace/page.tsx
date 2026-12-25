import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { LOCALES } from "@/config/locales";
import { marketplaceCopy } from "@/config/marketplace-copy";
import { flagOf, liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { listListings } from "@/server/marketplace";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { ListCompany, MarketplaceCards } from "@/ui/site/MarketplaceClient";
import { marketCopy } from "@/config/market-copy";
import { listAreas } from "@/server/exchange";
import { marketCounts, marketList, marketTenderList, publicAgents } from "@/server/market";
import { exchangeViewer } from "@/lib/exchange-session";
import { MarketBoard } from "@/ui/market/MarketBoard";
import { pickLang } from "@/lib/exchange-rules";
import "@/ui/market/market.css";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ tab?: string }> };
const TABS = ["demand", "supply", "companies", "agents"] as const;
type Tab = (typeof TABS)[number];
const brand = process.env.SITE_NAME ?? "Legend Partner";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const m = marketCopy(locale);
  return { title: `${m.eyebrow} · ${m.title}`, description: m.sub, alternates: { canonical: `/${locale}/persona/marketplace` } };
}

// Marketplace (Javad 2026-12-25): the Persona Marketplace became one market with four lists. Demand and Supply are
// two-door posts companies chose to show, without names (plus public tenders as real demand); Companies is the Persona
// directory (Javad 2026-12-11: real opt-in listings first, example cards clearly labelled); Agents are company agents
// shown without names. Reached from the Persona page.
export default async function Marketplace({ params, searchParams }: Props) {
  const { locale } = await params;
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "demand";
  const c = marketplaceCopy(locale);
  const m = marketCopy(locale);
  const lang = LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
  const dir = LOCALES[locale as keyof typeof LOCALES]?.dir ?? "ltr";
  const db = getDb();
  const [listings, cat, countries, ind, counts, areaRows, me] = await Promise.all([listListings(db, { locale }), getCatalog(db), visitorCountries(locale), visitorIndustry().catch(() => undefined), marketCounts(db), listAreas(db), exchangeViewer().catch(() => null)]);
  const areas = areaRows.filter((a) => a.open).map((a) => ({ slug: a.slug, name: pickLang(a.name, lang) }));
  const industries = liveOf(cat).map((i) => ({ slug: i.slug, name: (i.name as Record<string, string>)[lang] ?? i.name.en }));
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const codes = [...new Set([...cat.sites.map((s) => s.country), ...countries])].filter((x) => /^[A-Z]{2}$/.test(x));
  const countryChips = codes.map((code) => ({ code, label: `${flagOf(code)} ${names.of(code) ?? code}` }));
  const cards = listings.map((l) => ({ id: l.id, name: l.name, country: names.of(l.country) ?? l.country, flag: flagOf(l.country), industry: l.industry, industryName: l.industryName, region: l.region, offers: l.offers, needs: l.needs, website: l.website, own: l.own, trust: l.trust }));
  const mcp = `${process.env.APP_URL ?? ""}/api/mcp`;
  const kind = tab === "supply" ? "offer" : "need";
  const boardCards = tab === "demand" || tab === "supply" ? (await marketList(db, { kind, lang })).map((x) => ({ ...x, countryName: x.country ? (names.of(x.country) ?? x.country) : null })) : [];
  const tenders = tab === "demand" ? (await marketTenderList(db, { lang })).map((t) => ({ id: t.id, title: t.title, buyer: t.buyer, countryName: names.of(t.country) ?? t.country, areaName: t.areaName, url: t.url, deadline: t.deadline })) : [];
  const agents = tab === "agents" ? await publicAgents(db, lang) : [];
  const n: Record<Tab, number> = { demand: counts.demand + counts.tenders, supply: counts.supply, companies: listings.length, agents: counts.agents };
  const tabLabel: Record<Tab, string> = { demand: m.tabs.demand, supply: m.tabs.supply, companies: m.tabs.companies, agents: m.tabs.agents };
  return (
    <main>
      <section className="lp-sec dark lp-mk-hero">
        <div className="lp-wrap">
          <Link className="lp-link back" href={`/${locale}/persona`}>{dir === "rtl" ? "→" : "←"} {c.back}</Link>
          <span className="lp-eyebrow">{m.eyebrow}</span>
          <h1>{m.title}</h1>
          <p className="lede">{m.sub}</p>
          <div className="lp-mk-flow" aria-label={c.flow.caption}>
            <div className="node you">{c.flow.you}</div>
            <div className="link" aria-hidden="true">⇄</div>
            <div className="node hub"><span className="dot" />{c.flow.market}</div>
            <div className="link" aria-hidden="true">⇄</div>
            <div className="node pair"><span>{c.flow.others}</span><span>{c.flow.assistants}</span></div>
          </div>
          <ol className="mk-rules">{m.rules.map((r, i) => <li key={r}><b>{String(i + 1).padStart(2, "0")}</b>{r}</li>)}</ol>
        </div>
      </section>
      <section className="lp-sec paper" id="market">
        <div className="lp-wrap">
          <nav className="mk-tabs" aria-label={m.eyebrow}>
            {TABS.map((t) => <a key={t} href={`/${locale}/persona/marketplace?tab=${t}#market`} className={tab === t ? "on" : ""} aria-current={tab === t ? "page" : undefined}>{tabLabel[t]}<small>{n[t]}</small></a>)}
          </nav>
          {(tab === "demand" || tab === "supply") && (
            <MarketBoard c={m} kind={kind} cards={boardCards} tenders={tenders} areas={areas} locale={locale} lang={lang} country={countries[0] ?? "IT"} brand={brand} side={me?.as ?? null} />
          )}
          {tab === "companies" && <MarketplaceCards c={c} cards={cards} industries={industries} brand={brand} locale={locale} />}
          {tab === "agents" && (
            <>
              {agents.length ? (
                <div className="mk-grid">
                  {agents.map((a) => (
                    <article key={a.id} className={`mk-card ${a.mission === "find" ? "need" : "offer"}`}>
                      <div className="hd"><span className="k">{a.kind === "own" ? m.agents.own : m.agents.outside}</span><span className="c">{a.country ? (names.of(a.country) ?? a.country) : ""}</span></div>
                      <div className="bd">
                        <h3>{a.mission === "find" ? m.agents.find : m.agents.sell}: {a.brief}</h3>
                        <div className="meta">{a.areaName && <span className="tag">{a.areaName}</span>}{a.trade && <span className="tag">{a.trade}</span>}{a.trust && <span className="tag ok">{a.trust === "verified" ? m.card.verified : m.card.basic}</span>}</div>
                        <dl><dt>{m.agents.where}</dt><dd>{a.countries.length ? a.countries.map((x) => names.of(x) ?? x).join(", ") : m.agents.anywhere}</dd></dl>
                        <span className="hidden">{m.card.hidden}</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mk-empty"><span>{m.empty.agents}</span><a className="lp-btn line sm" href={me ? `/${me.as}/agent` : "/portal/login?next=/portal/agent"}>{m.agents.setup}</a></div>
              )}
              <div className="mk-agents-box"><b>{m.agents.forAgents}</b>{m.agents.forAgentsText.replace("{url}", mcp)} <a className="lp-link" href="/.well-known/agent-card.json">{m.agents.agentCard}</a></div>
            </>
          )}
        </div>
      </section>
      {tab === "companies" && <section className="lp-sec dark" id="list">
        <div className="lp-wrap lp-mk-join">
          <div>
            <h2 className="big">{c.list.title}</h2>
            <p className="lede">{c.list.sub}</p>
            <p className="lp-net-trust">🔒 {c.disclosure}</p>
            <p className="lp-net-trust">⇄ {c.agents.replace("{url}", mcp)}</p>
          </div>
          <div className="lp-net-join">
            <ListCompany c={c} brand={brand} locale={locale} countries={countryChips} industries={industries} country0={countries[0] ?? codes[0] ?? "IT"} industry0={ind?.slug ?? null} />
          </div>
        </div>
      </section>}
    </main>
  );
}
