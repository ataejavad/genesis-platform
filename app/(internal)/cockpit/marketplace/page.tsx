import { getDb } from "@/db";
import { marketplaceBoard } from "@/server/marketplace";
import { askBoard } from "@/server/persona-public";
import { marketBoard } from "@/server/market";
import { PageHead } from "@/ui/Shell";
import { decide, forwarded } from "./actions";

export const dynamic = "force-dynamic";

const text = (r: Record<string, string>[]) => r.map((o) => Object.values(o)[0]).join(" · ");

// Persona Marketplace (Javad 2026-12-11): listings wait for your OK before they are public; requests are passed on by hand
// for now (promise: within one working day; ops-watch flags them after 24 h).
export default async function MarketplaceCockpit() {
  const [b, asked, m] = await Promise.all([marketplaceBoard(getDb()), askBoard(getDb()), marketBoard(getDb())]);
  return (
    <>
      <PageHead title="Persona Marketplace" crumbs="Cockpit › Growth" sub="Companies list their Persona on /persona/marketplace. A listing goes public only after you press Publish. Requests from visitors and AI assistants (MCP) are passed on to the listed company: email them the request, then mark it passed on." />
      <section className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card stat"><div className="label">Live listings</div><div className="value">{b.live}</div></div>
        <div className="card stat"><div className="label">Waiting for you</div><div className="value">{b.pending}</div><div className="muted small">promise: checked in 2 working days</div></div>
        <div className="card stat"><div className="label">Open requests</div><div className="value">{b.open}</div><div className="muted small">promise: passed on in 1 working day</div></div>
        <div className="card stat"><div className="label">Requests (last 100)</div><div className="value">{b.requests.length}</div></div>
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <b>Marketplace: demand, supply, agents</b>
        <p className="muted small">Posts companies chose to show (no names in public), EU public tenders (daily, TED) and the agents companies switched on. &quot;Interested&quot; opens the same double opt-in match as Supply &amp; demand; matches waiting 72 h show in Needs you.</p>
        <div className="grid g4" style={{ margin: "10px 0" }}>
          <div className="card stat"><div className="label">Open demand</div><div className="value">{m.counts.demand}</div><div className="muted small">+ {m.counts.tenders} public tenders</div></div>
          <div className="card stat"><div className="label">Open supply</div><div className="value">{m.counts.supply}</div></div>
          <div className="card stat"><div className="label">Agents (all)</div><div className="value">{m.agents.length}</div><div className="muted small">{m.counts.agents} public · {m.hits} results found</div></div>
          <div className="card stat"><div className="label">&quot;Interested&quot; (30 days)</div><div className="value">{m.interest30d}</div></div>
        </div>
        {m.agents.length ? (
          <table className="small" style={{ width: "100%" }}>
            <thead><tr><th align="left">Company</th><th align="left">Agent</th><th align="left">Mission</th><th align="left">May</th><th align="left">Status</th><th align="left">Last run</th></tr></thead>
            <tbody>{m.agents.map(({ a, org, partner }) => <tr key={a.id}><td>{org ?? partner ?? "?"}{a.demo ? " (demo)" : ""}</td><td>{a.kind === "outside" ? "outside (key)" : "ours"} · {a.name}{a.public ? " · public" : ""}</td><td>{a.mission}: {a.brief.slice(0, 80)}</td><td>{a.authority}</td><td>{a.status}</td><td>{a.lastRunAt?.toISOString().slice(0, 16).replace("T", " ") ?? "—"}</td></tr>)}</tbody>
          </table>
        ) : <p className="muted small">No agents yet.</p>}
        {m.tenders.length > 0 && <p className="muted small" style={{ marginTop: 8 }}>Latest tenders: {m.tenders.slice(0, 5).map((t) => `${t.country} · ${t.title.slice(0, 60)}`).join(" | ")}</p>}
      </section>
      <section className="card" style={{ marginBottom: 18 }}>
        <b>Listings</b>
        <table className="small" style={{ width: "100%", marginTop: 8 }}>
          <thead><tr><th align="left">Company</th><th align="left">Where</th><th align="left">Offers</th><th align="left">Looking for</th><th align="left">Contact</th><th align="left">Status</th><th /></tr></thead>
          <tbody>
            {b.listings.map((l) => (
              <tr key={l.id}>
                <td>{l.name}{l.source === "internal" ? " (us)" : l.source === "persona" ? " (from its Persona)" : ""}{l.website ? <> · <a href={l.website} target="_blank" rel="noopener noreferrer">site</a></> : null}</td>
                <td>{l.industry ?? "other"} · {l.country}</td>
                <td>{text(l.offers)}</td>
                <td>{text(l.needs) || "—"}</td>
                <td>{l.contactEmail ?? "—"}</td>
                <td>{l.status}</td>
                <td>
                  <form action={decide} className="row" style={{ gap: 6 }}>
                    <input type="hidden" name="id" value={l.id} />
                    {l.status !== "live" && <button className="btn sm primary" name="status" value="live">Publish</button>}
                    {l.status !== "hidden" && <button className="btn sm" name="status" value="hidden">Hide</button>}
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <b>Requests</b>
        {b.requests.length ? (
          <table className="small" style={{ width: "100%", marginTop: 8 }}>
            <thead><tr><th align="left">When</th><th align="left">To</th><th align="left">Need</th><th align="left">From</th><th align="left">Via</th><th align="left">Status</th><th /></tr></thead>
            <tbody>
              {b.requests.map(({ r, to, toEmail, own }) => (
                <tr key={r.id}>
                  <td>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td>{to}{own === "internal" ? " (us)" : toEmail ? ` · ${toEmail}` : ""}</td>
                  <td style={{ maxWidth: 360 }}>{r.need}</td>
                  <td>{r.fromCompany ?? "—"} · {r.fromEmail}</td>
                  <td>{r.via === "mcp" ? "AI assistant (MCP)" : r.via}</td>
                  <td>{r.status}</td>
                  <td>
                    {r.status === "new" && (
                      <form action={forwarded} className="row" style={{ gap: 6 }}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="btn sm primary" name="status" value="forwarded">{own === "internal" ? "Answered" : "Passed on"}</button>
                        <button className="btn sm" name="status" value="closed">Close (spam)</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted small">No requests yet.</p>}
      </section>
      <section className="card" style={{ marginTop: 18 }}>
        <b>Questions to company Personas (last 30 days)</b>
        <p className="muted small">Visitors and AI assistants (MCP ask_persona) ask a listed company&apos;s Persona; it answers from public facts only (AI within caps, else built-in answers). Text is not stored.</p>
        {asked.length ? (
          <table className="small" style={{ width: "100%", marginTop: 8 }}>
            <thead><tr><th align="left">Persona</th><th align="right">Questions</th><th align="right">by AI</th></tr></thead>
            <tbody>{asked.map((r) => <tr key={r.persona}><td>{r.persona}</td><td align="right">{r.n}</td><td align="right">{r.ai}</td></tr>)}</tbody>
          </table>
        ) : <p className="muted small">No questions yet.</p>}
      </section>
    </>
  );
}
