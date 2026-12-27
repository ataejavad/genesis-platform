import Link from "next/link";
import { getDb } from "@/db";
import { demandWithoutHub, marketFilters } from "@/server/market-filters";
import { FilterDecision } from "../systems/Forms";
import { hubStatus } from "@/server/hubs";
import { getCatalog, listIndustriesRaw, listSites } from "@/server/catalog";
import { latestResearch } from "@/server/industry-sites";
import { jobBoard } from "@/server/orchestrator";
import { taxonomyNodes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { IndustryEditor, RunFactory, SiteEditor, SiteOps, StartIndustry, TradeLive } from "./Forms";
import { tradeStatus } from "@/server/trades";
import { checkupFunnel } from "@/server/checkup";
import { PageHead } from "@/ui/Shell";

const steps = [
  ["🎯", "Pick", "Market selection scores sub-industry × country"],
  ["➕", "Add a row", "Industry (NACE 2.1) and country site below: no code"],
  ["🏭", "Factory fills it", "Research on the web, translations, one page per language"],
  ["✅", "Approve once", "You approve the first page; news and translations then publish by themselves"],
  ["📈", "Expand or pause", "Value KPI decides: more countries, keep, or pause the row"],
];

// One template, copied per industry × country by data alone (Javad 2026-12-11): a new industry or country is a row here.
export const dynamic = "force-dynamic";

export default async function Markets() {
  const db = getDb();
  await getCatalog(db); // warms the research snapshot hubStatus reads
  const [hubs, funnel, filters, inds, sites, research, apqc, jobs] = await Promise.all([
    hubStatus(db).catch(() => []), checkupFunnel(db).catch(() => []), marketFilters(db), listIndustriesRaw(db), listSites(db), latestResearch(db),
    db.select({ code: taxonomyNodes.code, name: taxonomyNodes.name }).from(taxonomyNodes).where(eq(taxonomyNodes.scheme, "apqc")), jobBoard(db),
  ]);
  const trade = await tradeStatus(db).catch(() => null);
  const demand = await demandWithoutHub(db, inds.map((h) => h.slug));
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const factory = jobs.find((j) => j.id === "hubs.factory");
  const apqcList = apqc.sort((a, b) => parseFloat(a.code) - parseFloat(b.code)).map((a) => ({ code: a.code, name: a.name.en }));
  const name = (slug: string) => inds.find((i) => i.slug === slug)?.name.en ?? slug;
  return (
    <main>
      <PageHead title="Markets & hubs" crumbs="Cockpit › Growth" sub="One template, copied per industry × country. Add an industry or a country as a row; the hub factory researches, translates and drafts the pages." actions={<a className="btn" href="https://github.com/ataejavad/genesis-platform/actions/workflows/market-selection.yml" target="_blank" rel="noreferrer">Run selection (GitHub) ↗</a>} />
      <div className="flow card" style={{ marginBottom: 16, gridTemplateColumns: "repeat(5, minmax(150px, 1fr))" }}>
        {steps.map(([icon, title, what]) => (
          <div key={title} className="stage"><div className="node"><b>{icon} {title}</b><div className="muted small">{what}</div></div></div>
        ))}
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Start an industry</h3><span className="more muted small">One sentence, any language: the trade and the country. The system finds the NACE code, names and languages, adds the rows and starts the hub factory. Also in Telegram: /industry bakeries, Italy. Nothing goes public before you approve.</span></div>
        <StartIndustry />
      </div>
      <div className="card table-wrap" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Industry × country sites</h3><span className="badge ok">rows</span><span className="more muted small">Hub factory: daily 10:00 · last run {factory?.lastAt ? new Date(factory.lastAt).toISOString().slice(0, 16).replace("T", " ") : "never"} {factory?.ok === false && <span className="badge warn">failed: {factory.error}</span>}</span><RunFactory /></div>
        <table className="table"><thead><tr><th>Site</th><th>Status</th><th>Research</th><th>Languages</th><th>Pages live</th><th>Waiting for you</th><th>KPI this month</th><th>Checks</th><th /></tr></thead>
          <tbody>{sites.map((st) => {
            const h = hubs.find((x) => x.industry === st.industry && x.country === st.country);
            const r = research.find((x) => x.research.industry === st.industry && x.research.country === st.country);
            return (
              <tr key={st.industry + st.country}>
                <td><b>{name(st.industry)}</b> · {st.country}<div className="muted small">{st.label.en}</div></td>
                <td><span className={`badge ${st.status === "live" ? "ok" : st.status === "paused" ? "gray" : ""}`}>{st.status}</span>{st.lastError && <div className="small" style={{ color: "var(--bad, #b42318)" }}>{st.lastError.slice(0, 120)}</div>}</td>
                <td className="small">{r ? <>{r.research.researchedAt} · v{r.version} <span className="muted">({r.source})</span></> : "—"}<div className="muted">every {st.researchEveryDays} d{st.nextResearchAt ? ` · due ${st.nextResearchAt.toISOString().slice(0, 10)}` : ""}</div></td>
                <td className="small">{st.locales.join(", ")}</td>
                <td className="small">{h?.live.join(", ") || "—"}</td>
                <td className="small">{h?.waiting.length ? <Link href="/cockpit/approvals">{h.waiting.join(", ")}</Link> : "—"}</td>
                <td className="small">{h ? <><b>{h.leads}</b> / {h.kpi.target} <span className={`badge ${h.leads >= h.kpi.target ? "ok" : "warn"}`}>{Math.round((h.leads / h.kpi.target) * 100)}%</span></> : "—"}</td>
                <td className="small">{h?.issues.length ? h.issues.map((i) => <div key={i.where}>{i.level}: {i.where}, {i.why}</div>) : h ? <span className="badge ok">all sourced</span> : "—"}</td>
                <td><div className="row" style={{ gap: 6 }}><Link className="btn sm" href={`/en-gb/hub/${st.industry}/${st.country.toLowerCase()}`}>Open</Link><SiteOps industry={st.industry} country={st.country} status={st.status} /></div></td>
              </tr>
            );
          })}
          {!sites.length && <tr><td colSpan={9} className="muted">No sites yet: add one below.</td></tr>}</tbody></table>
        <details style={{ marginTop: 12 }}><summary className="btn sm">+ Add a country site</summary><div style={{ marginTop: 12 }}><SiteEditor industries={inds.map((i) => ({ slug: i.slug, name: `${i.icon} ${i.name.en}` }))} /></div></details>
      </div>
      <div className="card table-wrap" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Industries</h3><span className="badge ok">rows</span><span className="more muted small">NACE Rev. 2.1 (full tree in the database) × APQC processes. idea = only in Explore · planned = coming · live = in menus.</span></div>
        <table className="table"><thead><tr><th>Industry</th><th>NACE</th><th>APQC</th><th>Status</th><th>Chat words</th><th /></tr></thead>
          <tbody>{inds.map((i) => (
            <tr key={i.slug}>
              <td><b>{i.icon} {i.name.en}</b><div className="muted small">{[i.name.it, i.name.de, i.name.fa].filter(Boolean).join(" · ")}</div></td>
              <td className="small ltr">{i.nace.join(", ")}</td>
              <td className="small">{i.apqc.join(", ") || "—"}</td>
              <td><span className={`badge ${i.status === "live" ? "ok" : i.status === "paused" ? "gray" : ""}`}>{i.status}</span></td>
              <td className="small ltr" style={{ maxWidth: 260, wordBreak: "break-word" }}>{(i.keywords.all ?? "").slice(0, 120)}</td>
              <td><details><summary className="btn sm">Edit</summary><div style={{ marginTop: 10, minWidth: 640 }}><IndustryEditor apqc={apqcList} value={{ slug: i.slug, icon: i.icon, nace: i.nace, apqc: i.apqc, name: i.name, keywords: i.keywords.all ?? "", status: i.status, sort: i.sort }} /></div></details></td>
            </tr>
          ))}</tbody></table>
        <details style={{ marginTop: 12 }}><summary className="btn sm">+ Add an industry</summary><div style={{ marginTop: 12 }}><IndustryEditor apqc={apqcList} /></div></details>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Free check-up · funnel this month</h3><span className="badge ok">live database</span><span className="more muted small">One engine, two entrances: the form page and the home chat. Completed → plan unlocked with email (lead) → call requested.</span></div>
        <table className="table"><thead><tr><th>Industry</th><th>Entrance</th><th>Completed</th><th>Unlocked (lead)</th><th>Call requested</th></tr></thead>
          <tbody>
            {funnel.length === 0 && <tr><td colSpan={5} className="muted">No check-ups yet this month.</td></tr>}
            {funnel.map((f) => (
              <tr key={f.industry + f.entrance}>
                <td><b>{f.industry}</b></td><td>{f.entrance}</td><td className="num">{f.completed}</td>
                <td className="num">{f.unlocked} <span className="muted">({pct(f.unlocked, f.completed)})</span></td>
                <td className="num">{f.calls} <span className="muted">({pct(f.calls, f.unlocked)})</span></td>
              </tr>
            ))}
          </tbody></table>
      </div>
      {trade && (
        <div className="card table-wrap" style={{ marginBottom: 16 }}>
          <div className="card-head"><h3>Industry pages · country × language</h3><span className={`badge ${trade.live ? "ok" : "gray"}`}>{trade.live ? "live" : trade.files ? "preview (files)" : "preview"}</span><span className="more muted small">One address per country × language (/it-it/settori/…). Indexed only when ready, read by someone from the trade, and the switch is on.</span>{!trade.files && <TradeLive on={trade.live} />}</div>
          <table className="table"><thead><tr><th>Industry</th><th>Version</th><th>Address</th><th>State</th><th>Culture check</th></tr></thead>
            <tbody>{trade.versions.map((v) => (
              <tr key={v.industry + v.country + v.lang}>
                <td><b>{name(v.industry)}</b></td>
                <td className="small">{v.country} · {v.lang}</td>
                <td className="small"><a href={v.path} target="_blank" rel="noreferrer">{v.path}</a></td>
                <td><span className={`badge ${v.indexable ? "ok" : v.ready ? "" : "gray"}`}>{v.indexable ? "indexed" : v.ready ? "ready, noindex" : "coming"}</span></td>
                <td className="small">{v.issues.length ? v.issues.map((i, n) => <div key={n} style={{ color: i.level === "error" ? "var(--bad, #b42318)" : undefined }}>{i.level === "error" ? "✗" : "!"} {i.why}</div>) : <span className="muted">clean</span>}</td>
              </tr>
            ))}
            {!trade.versions.length && <tr><td colSpan={5} className="muted">No approved trade pack yet: the packs in data/trades wait in Approvals.</td></tr>}</tbody></table>
          {trade.withoutPack.length > 0 && <p className="muted small" style={{ margin: "8px 12px" }}>Industries with a site row but no trade pack yet (the hub factory writes one once a country is researched with its culture profile; until then they keep the old hub page): {trade.withoutPack.map(name).join(", ")}.</p>}
        </div>
      )}
      {filters.map((f) => (
        <div key={f.country} className="card table-wrap" style={{ marginBottom: 16 }}>
          <div className="card-head"><h3>Market selection · {f.country}</h3><span className="badge ok">run {f.day}</span><span className="more muted small">Data year {String(f.period)} · {f.dropped} divisions dropped (no data or no target firms) · approve or pause each filter: a paused filter stops the company finder.</span></div>
          <table className="table"><thead><tr><th>#</th><th>Filter (NACE division)</th><th>Score</th><th>Confidence</th><th>Your decision</th><th /></tr></thead>
            <tbody>{f.rows.map((r) => (
              <tr key={r.id}>
                <td className="muted">{r.rank}</td><td><b>{r.id}</b> {r.name}</td><td className="num"><b>{r.total}</b></td><td className="num">{Math.round(r.confidence * 100)}%</td>
                <td><span className={`badge ${r.decision === "approved" ? "ok" : r.decision === "paused" ? "gray" : ""}`}>{r.decision}</span></td>
                <td><FilterDecision country={f.country} nace={r.id} decision={r.decision} /></td>
              </tr>
            ))}</tbody></table>
        </div>
      ))}
      {!filters.length && <div className="card muted">No market-selection run found in data/market-selection/runs (GitHub Actions writes one each month).</div>}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h3>Demand from industries without a hub</h3><span className="more muted small">Check-ups and leads from trades we have no hub for, last 90 days: input for the next market-selection run.</span></div>
        <table className="table"><thead><tr><th>Industry</th><th>Country</th><th>Check-ups</th><th>Leads</th></tr></thead>
          <tbody>{demand.map((d) => <tr key={d.industry + d.country}><td><b>{d.industry}</b></td><td>{d.country}</td><td className="num">{d.checkups}</td><td className="num">{d.leads}</td></tr>)}
            {!demand.length && <tr><td colSpan={4} className="muted">None yet.</td></tr>}</tbody></table>
      </div>
      <p className="muted small" style={{ marginTop: 10 }}>Weights and data sources live in Git (src/server/market-selection). Approving and pausing a filter are your hard gate.</p>
    </main>
  );
}
