import Link from "next/link";
import { getDb } from "@/db";
import { RETENTION } from "@/server/retention";
import { visitorBoard } from "@/server/visitor";
import { funnelReport } from "@/server/funnel";
import { PageHead } from "@/ui/Shell";

export const dynamic = "force-dynamic";

const LEVELS = ["L0 country only", "L1 trade / needs", "L2 60-sec check", "L3 our email link", "L4 logged in"];

// Site visitors (Javad 2026-12-11): who comes to the public site, what they want, and whether the personalised blocks bring leads.
export default async function Visitors() {
  const b = await visitorBoard(getDb());
  const f = await funnelReport(getDb());
  const List = ({ title, rows }: { title: string; rows: [string, number][] }) => (
    <div className="card">
      <b>{title}</b>
      {rows.length ? <ul className="small" style={{ margin: "8px 0 0", paddingInlineStart: 18 }}>{rows.map(([k, n]) => <li key={k}>{k} · {n}</li>)}</ul> : <p className="muted small">None yet.</p>}
    </div>
  );
  return (
    <>
      <PageHead
        title="Site visitors"
        crumbs="Cockpit › Growth"
        sub={`Last 30 days. A record exists only for visitors who accepted all cookies, pressed "remember me" after the 60-second check, or came from our email link. Anonymous records are deleted after ${RETENTION.anonymousVisitorDays} days, records linked to a company, lead or customer ${RETENTION.knownVisitorDays} days after the last visit. Visitors can see (My data) and delete (Forget me) their record on the site.`}
      />
      <section className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card stat"><div className="label">Visitors with a record</div><div className="value">{b.visitors}</div><div className="muted small">{b.pageViews} page views</div></div>
        <div className="card stat"><div className="label">Prospects back from our emails</div><div className="value">{b.recognized}</div><div className="muted small">warm: call or write today</div></div>
        <div className="card stat"><div className="label">Leads from "for you" blocks</div><div className="value">{b.leadsFromBlocks}</div><div className="muted small">KPI: do personal blocks bring leads?</div></div>
        <div className="card stat"><div className="label">Companies known</div><div className="value">{b.companies.length}</div><div className="muted small">from check, email link or login</div></div>
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <b>Free company check funnel (last {f.days} days)</b>
        <div className="row small" style={{ gap: 16, flexWrap: "wrap", marginTop: 8 }}>
          <span>Opened: <b>{f.opened}</b></span>
          <span>Got the 60-second result: <b>{f.result}</b>{f.resultRate !== null ? ` (${f.resultRate}%)` : ""}</span>
          <span>Finished the full check: <b>{f.finished}</b></span>
        </div>
        <p className="muted small" style={{ margin: "6px 0 0" }}>Anonymous counts, no cookie. Javad 2026-12-31: if few visitors start or finish the check, we take it out.</p>
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <b>How well we know them</b>
        <div className="row small" style={{ gap: 16, flexWrap: "wrap", marginTop: 8 }}>{LEVELS.map((l, i) => <span key={l}>{l}: <b>{b.byLevel[i]}</b></span>)}</div>
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <b>Companies</b>
        {b.companies.length ? (
          <table className="small" style={{ width: "100%", marginTop: 8 }}>
            <thead><tr><th align="left">Company</th><th align="left">Industry</th><th align="left">Level</th><th align="left">Needs</th><th align="left">Visits</th><th align="left">CRM</th><th align="left">Last seen</th></tr></thead>
            <tbody>
              {b.companies.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}{c.vat === "verified" ? " ✓" : ""}</td>
                  <td>{c.industry ?? "?"} · {c.country ?? "?"}</td>
                  <td>L{c.level}</td>
                  <td>{c.needs.join(", ") || "—"}</td>
                  <td>{c.visits} · {c.pageViews} pages</td>
                  <td>{c.prospectId ? <Link href={`/cockpit/crm#${c.prospectId}`}>{c.stage ?? "prospect"}</Link> : "not in CRM yet"}</td>
                  <td>{c.lastSeenAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted small">No company known yet.</p>}
      </section>
      <section className="grid g4">
        <List title="Industries" rows={b.industries} />
        <List title="Needs" rows={b.needs} />
        <List title="Searches" rows={b.terms} />
        <List title="Sources" rows={b.sources} />
      </section>
    </>
  );
}
