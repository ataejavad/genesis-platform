import Link from "next/link";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { organizations } from "@/db/schema";
import { listOrders, listPackages, listProjects } from "@/server/projects";
import { Progress } from "@/ui/bits";
import { PageHead } from "@/ui/Shell";
import { NewProjectForm, OrderActions } from "./Forms";
import { autoContractSwitch, contractModeSwitch } from "./actions";
import { autoContractOn } from "@/server/contracts";

const eur = (n: number) => `€${n.toLocaleString("en-GB")}`;
const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

// Step 7: every order becomes a project from a catalogue package; tasks go to partners; milestones to the customer.
export default async function Projects() {
  const db = getDb();
  const [orders, { rows, kpi }, packages, customers, autoOn] = await Promise.all([
    listOrders(db), listProjects(db), listPackages(db),
    db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(eq(organizations.kind, "customer")),
    autoContractOn(db),
  ]);
  const pkgTitle = (slug: string) => packages.find((p) => p.slug === slug)?.title ?? slug;
  return (
    <main className="stack">
      <PageHead title="Projects" crumbs="Cockpit › Delivery" sub="Order → project from a package → partners → QA → customer accepts each milestone (invoiceable) → monthly service starts." />
      <section className="grid g4">
        <div className="card stat"><div className="label">From the catalogue</div><div className="value">{pct(kpi.cataloguePct)}</div><div className="delta muted">target 80%+ (else we become an agency)</div></div>
        <div className="card stat"><div className="label">Avg margin (closed)</div><div className="value">{pct(kpi.avgMarginPct)}</div><div className="delta muted">target 30%+</div></div>
        <div className="card stat"><div className="label">Running</div><div className="value">{kpi.running}</div></div>
        <div className="card stat"><div className="label">Need a look</div><div className="value">{kpi.flagged}</div><div className="delta muted">late, budget, margin, waiting</div></div>
      </section>

      <div className="card">
        <h3>Orders before start ({orders.length})</h3>
        <p className="muted small">Send contract → customer signs with a code → deposit request → paid in Finance → the project starts by itself.</p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <b>Contract by itself for standard packages</b>
          <span className={`badge ${autoOn ? "ok" : "gray"}`}>{autoOn ? "ON" : "OFF"}</span>
          <span className="muted small grow">When ON, a catalogue package order with contract gets it at once (no Send contract click). Agreed room prices and supplier packages still wait for you. Switch on only after the contract text and prices are confirmed.</span>
          <form action={autoContractSwitch}><input type="hidden" name="on" value={autoOn ? "0" : "1"} /><button className={`btn sm ${autoOn ? "" : "primary"}`}>{autoOn ? "Switch off" : "Switch on"}</button></form>
        </div>
        <details style={{ marginBottom: 8 }}>
          <summary className="small"><b>Contract or direct purchase, per package</b> <span className="muted">({packages.filter((p) => p.contractMode === "direct").length} direct)</span></summary>
          <p className="muted small">Direct = bought like an ordinary service: no contract; the terms and DPA the buyer accepts at checkout (version, time, IP kept on the order) are the agreement, and the payment request goes out at once. With contract = contract to sign first. Agreed room work always has a contract.</p>
          <div className="list">{packages.filter((p) => p.slug !== "room-work").map((p) => (
            <div key={p.slug} className="item">
              <span className="grow">{p.title} <span className="muted small">· €{p.setupEur} + €{p.monthlyEur}/mo</span></span>
              <span className={`badge ${p.contractMode === "direct" ? "ok" : "gray"}`}>{p.contractMode === "direct" ? "direct purchase" : "with contract"}</span>
              <form action={contractModeSwitch}><input type="hidden" name="slug" value={p.slug} /><input type="hidden" name="mode" value={p.contractMode === "direct" ? "contract" : "direct"} /><button className="btn sm">{p.contractMode === "direct" ? "Ask for a contract" : "Make direct"}</button></form>
            </div>
          ))}</div>
        </details>
        {orders.length === 0 && <p className="muted">None waiting. Orders arrive from the marketplace, the customer dashboard and the CRM.</p>}
        <div className="list">{orders.map(({ order: o, company }) => (
          <div key={o.id} className="item" style={{ flexWrap: "wrap", alignItems: "start" }}>
            <div className="grow"><b>{pkgTitle(o.packageSlug)}</b> <span className="muted small">· {company ?? o.company} · {o.source} · {o.country ?? ""} {o.vat ? `· VAT ${o.vat}${o.vatValid === true ? " ✓ VIES" : o.vatValid === false ? " ✗ not valid in VIES (Italian VAT charged)" : " (VIES not checked)"}` : ""} · {o.createdAt.toISOString().slice(0, 10)}</span>{o.note && <div className="small muted">“{o.note}”</div>}</div>
            {o.status === "new" ? <OrderActions id={o.id} email={o.email ?? ""} /> : o.status === "contract" ? <Link className="badge warn" href={`/cockpit/contracts/${o.contractId}`}>contract sent · waiting for signature</Link> : <Link className="badge warn" href="/cockpit/finance">signed · deposit €{o.depositEur} requested</Link>}
          </div>
        ))}</div>
      </div>

      <div className="card table-wrap">
        <h3>Projects ({rows.length})</h3>
        <table className="table">
          <thead><tr><th>Project</th><th>Package</th><th>Risk</th><th>Status</th><th>Progress</th><th>Price</th><th>Cost</th><th>Margin</th><th>Due</th><th>Look at</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.project.id}>
              <td><Link href={`/cockpit/projects/${r.project.id}`}><b>{r.project.code}</b></Link> {r.project.title}<div className="muted small">{r.company ?? "internal"}</div></td>
              <td className="small">{r.project.packageSlug ?? "custom"}</td>
              <td><span className={`badge ${r.project.risk === "high" ? "bad" : r.project.risk === "medium" ? "warn" : "gray"}`} title={r.project.riskWhy.join(", ")}>{r.project.risk}</span></td>
              <td>{r.project.status}</td>
              <td style={{ width: 110 }}><Progress value={Math.round(r.health.progress * 100)} /></td>
              <td className="num">{eur(r.project.priceEur)}</td>
              <td className="num">{eur(r.costEur)}</td>
              <td className="num">{pct(r.health.marginPct)}</td>
              <td className="small">{r.project.dueAt.toISOString().slice(0, 10)}</td>
              <td className="small">{r.health.flags.map((f) => <div key={f} className="badge warn" style={{ marginBottom: 2 }}>{f}</div>)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>

      <NewProjectForm customers={customers} packages={packages} />
    </main>
  );
}
