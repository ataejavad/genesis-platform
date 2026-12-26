import Link from "next/link";
import { getDb } from "@/db";
import { LOCALES } from "@/config/locales";
import { marketCopy } from "@/config/market-copy";
import { marketCounts, marketList, marketTenderList } from "@/server/market";
import "./market.css";

type Row = { id: string; title: string; area: string | null; country: string | null; tender?: boolean };

/**
 * Home band (Javad 2026-12-26): the marketplace gets its own section on the home page: live counts, the newest
 * demand and supply (no names, real posts only; public tenders top up demand) and the way in for a company's agent.
 */
export async function MarketBand({ locale }: { locale: string }) {
  const lang = LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
  const m = marketCopy(locale);
  const db = getDb();
  const [counts, needs, offers, tenders] = await Promise.all([
    marketCounts(db).catch(() => ({ demand: 0, supply: 0, tenders: 0, agents: 0 })),
    marketList(db, { kind: "need", lang, limit: 3 }).catch(() => []),
    marketList(db, { kind: "offer", lang, limit: 3 }).catch(() => []),
    marketTenderList(db, { lang, limit: 3 }).catch(() => []),
  ]);
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const region = (c: string | null) => (c && /^[A-Z]{2}$/.test(c) ? (names.of(c) ?? c) : null);
  const demand: Row[] = [
    ...needs.map((x) => ({ id: x.id, title: x.title, area: x.areaName, country: region(x.country) })),
    ...tenders.map((t) => ({ id: t.id, title: t.title, area: t.areaName, country: region(t.country), tender: true })),
  ].slice(0, 3);
  const supply: Row[] = offers.map((x) => ({ id: x.id, title: x.title, area: x.areaName, country: region(x.country) }));
  const base = `/${locale}/marketplace`;
  const stats = [
    { k: "demand", n: counts.demand + counts.tenders, label: m.tabs.demand },
    { k: "supply", n: counts.supply, label: m.tabs.supply },
    { k: "agents", n: counts.agents, label: m.tabs.agents },
  ];
  const list = (rows: Row[], kind: "need" | "offer", tab: string) => (
    <div className="mk-band-col">
      <div className="mk-band-hd"><span>{kind === "need" ? m.home.latestNeed : m.home.latestOffer}</span><Link href={`${base}?tab=${tab}`}>{m.tabs[tab as "demand" | "supply"]} →</Link></div>
      {rows.length === 0 ? (
        <p className="mk-band-none">{m.home.none} <Link href={`/${locale}#two-doors`}>{m.empty.post[kind]} →</Link></p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`${base}?tab=${tab}`}>
                <span className="t">{r.title}</span>
                <span className="m">{[r.tender ? m.tender.badge : m.card[kind], r.area, r.country].filter(Boolean).join(" · ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return (
    <section className="lp-sec paper mk-band" id="marketplace">
      <div className="lp-wrap">
        <div className="lp-head-row">
          <div>
            <span className="lp-eyebrow">{m.eyebrow}</span>
            <h2 className="big">{m.home.title}</h2>
            <p className="lede">{m.home.sub}</p>
          </div>
          <Link className="lp-btn or" href={base}>{m.home.open} →</Link>
        </div>
        <div className="mk-band-stats">
          {stats.map((s) => (
            <Link key={s.k} href={`${base}?tab=${s.k}`}><b>{s.n}</b><span>{s.label}</span></Link>
          ))}
        </div>
        <div className="mk-band-grid">
          {list(demand, "need", "demand")}
          {list(supply, "offer", "supply")}
          <div className="mk-band-col mk-band-agent">
            <div className="mk-band-hd"><span>{m.home.agent}</span></div>
            <p>{m.home.agentText}</p>
            <div className="acts">
              <Link className="lp-btn line sm" href="/portal/agent">{m.home.agent} →</Link>
              <Link className="lp-link" href={`${base}?tab=agents#agents`}>{m.home.forAgents}</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
