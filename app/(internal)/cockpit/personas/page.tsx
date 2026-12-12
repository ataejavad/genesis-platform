import { AREAS, MODULES_P } from "@/config/persona-modules";
import { getDb } from "@/db";
import { fileRequests, gateProgress, moduleBoard, personaBoard, staleSuggestions } from "@/server/persona";
import { intakeBoard, staleIntakeSuggestions } from "@/server/persona-intake";
import { PageHead } from "@/ui/Shell";
import { RunJob } from "../agents/Forms";
import { addFactFromCockpit, moduleMode } from "./actions";

export const dynamic = "force-dynamic";

const STATE: Record<string, string> = { open: "ok", waitlist: "warn", hidden: "gray" };
const KINDS = [...new Set(AREAS.flatMap((a) => a.kinds))];

/*
 * Cockpit › Company brains (doc 00 §10): every company brain (persona #0 = us), the service modules that work on them
 * with their gate and on/off, and the company gates G1–G3 measured from real data. Demo companies are listed but
 * never counted in gates or KPIs.
 */
export default async function CompanyBrains() {
  const db = getDb();
  const [gates, modules, personas, stale, requests, intakes, unread] = await Promise.all([gateProgress(db), moduleBoard(db), personaBoard(db), staleSuggestions(db), fileRequests(db), intakeBoard(db), staleIntakeSuggestions(db)]);
  const customers = personas.filter((p) => p.org.kind === "customer");
  return (
    <main className="stack">
      <PageHead title="🧠 Company brains" sub="One company brain (persona) per company; every service is a module that reads and writes it. Front service still open: modules open with their first paying customer, or when you switch them on." />

      <div className="grid g3">
        {gates.map((g) => (
          <div className="card stack" key={g.id} style={{ gap: 6 }}>
            <div className="row"><b>{g.id}</b><span className="small muted">{g.label}</span><span className="spacer" /><span className={`badge ${g.met ? "ok" : "gray"}`}>{g.met ? "met" : "open"}</span></div>
            <div className="num" style={{ fontSize: 24, fontWeight: 800 }}>{g.value} / {g.target}</div>
            <div className="progress" aria-hidden><span style={{ width: `${Math.min(100, Math.round((g.value / Math.max(1, g.target)) * 100))}%` }} /></div>
            <div className="small muted">{g.note}</div>
          </div>
        ))}
      </div>

      <h2>🧩 Service modules</h2>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Module</th><th>Gate</th><th>State</th><th>Paying</th><th>MRR</th><th>Asked</th><th>Reads → writes</th><th>Needs</th><th>Control</th></tr></thead>
          <tbody>
            {modules.map((m) => (
              <tr key={m.id}>
                <td>{m.icon} <b>{m.name.en}</b>{m.highRisk && <div className="small muted">⚖️ AI Act high-risk: suggestions only</div>}<div className="small muted">{m.products.join(", ")}</div></td>
                <td>{m.gate}</td>
                <td><span className={`badge ${STATE[m.state]}`}>{m.state}</span><div className="small muted">{m.why}</div></td>
                <td className="num">{m.paying}</td>
                <td className="num">€{m.mrr}</td>
                <td className="num">{m.interested}</td>
                <td className="small">{m.reads.join(", ")} → {m.writes.join(", ")}</td>
                <td className="small">{(m.uses ?? []).join(", ") || "–"}</td>
                <td>
                  <div className="row" style={{ gap: 4 }}>
                    {(["on", "off", "auto"] as const).map((mode) => (
                      <form action={moduleMode} key={mode}><input type="hidden" name="module" value={m.id} /><input type="hidden" name="mode" value={mode} /><button className={`btn sm ${mode === "on" ? "ok" : mode === "off" ? "danger" : ""}`} disabled={(mode === "auto" && m.switched === null) || (mode === "on" && m.switched === true) || (mode === "off" && m.switched === false)}>{mode === "on" ? "Open" : mode === "off" ? "Hide" : "Auto"}</button></form>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">{MODULES_P.length} modules. A new service = one row in src/config/persona-modules.ts with its product slugs; who delivers it stays per subscription (switchSupplier).</p>

      {requests.length > 0 && (
        <>
          <h2>✍️ Customers asked to add to their file ({requests.length})</h2>
          <div className="stack">
            {requests.map((r) => (
              <form action={addFactFromCockpit} className="card stack" key={r.id} style={{ gap: 6 }}>
                <div className="small"><b>{r.company}</b> · {r.at.toISOString().slice(0, 16).replace("T", " ")} · “{r.text}”</div>
                <input type="hidden" name="orgId" value={r.orgId} /><input type="hidden" name="requestId" value={r.id} />
                <div className="row" style={{ gap: 6 }}>
                  <select name="kind" defaultValue="contract" aria-label="Kind">{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
                  <input name="title" required placeholder="Title" style={{ flex: 1, minWidth: 200 }} />
                  <input name="amountEur" type="number" min={0} placeholder="€" style={{ width: 90 }} />
                  <input name="dueAt" type="date" aria-label="Deadline" />
                  <input name="detail" placeholder="Detail" style={{ minWidth: 160 }} />
                  <button className="btn sm ok">Add to file + answer</button>
                </div>
              </form>
            ))}
          </div>
        </>
      )}

      <h2>📥 What customers gave their Persona to read ({intakes.length})</h2>
      <p className="small muted" style={{ marginTop: -6 }}>Website, text and text files are read at once (AI reader when allowed, else the built-in reader) and become suggestions the customer keeps or drops. PDF, Office and pictures go to the team as a &quot;file&quot; request above (promise: 1 working day). {unread.length ? `${unread.length} suggestions waiting > 7 days for the customer.` : ""}</p>
      <div className="card table-wrap">
        {intakes.length ? (
          <table>
            <thead><tr><th>Company</th><th>What</th><th>Read by</th><th>Suggested</th><th>Status</th><th>When</th></tr></thead>
            <tbody>
              {intakes.map(({ i, company }) => (
                <tr key={i.id}>
                  <td>{company}</td>
                  <td className="small">{i.kind === "website" ? "🌐" : i.kind === "file" ? "📎" : "✍️"} {i.label}</td>
                  <td className="small">{i.readBy}</td>
                  <td className="num">{i.suggested}</td>
                  <td><span className={`badge ${i.status === "done" ? "ok" : i.status === "team" ? "warn" : "gray"}`}>{i.status}</span>{i.error ? <span className="small muted"> {i.error}</span> : null}</td>
                  <td className="small">{i.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted small">Nothing read yet.</p>}
      </div>

      <h2>🗂️ Company brains ({customers.length} customers + persona #0)</h2>
      {stale.length > 0 && <div className="callout small">⏳ {stale.length} suggested task(s) wait more than 7 days for a customer's manager. Mention them in the next monthly call; never assign them yourself.</div>}
      <div className="card table-wrap">
        <table>
          <thead><tr><th>#</th><th>Company</th><th>Stage</th><th>Complete</th><th>Facts</th><th>People</th><th>Suggested</th><th>Modules</th><th>Version</th><th>Updated</th></tr></thead>
          <tbody>
            {personas.map((p) => (
              <tr key={p.id}>
                <td>{p.number === 0 ? "0" : ""}</td>
                <td><b>{p.org.kind === "internal" ? "Legend Partner (us)" : p.org.name}</b> {p.demo && <span className="badge gray">demo</span>}<div className="small muted">{[p.org.industry, p.org.country, p.seededFrom].filter(Boolean).join(" · ")}</div></td>
                <td>{p.stage}</td>
                <td><div className="progress" style={{ width: 80 }} title={`${p.completeness}%`}><span style={{ width: `${p.completeness}%` }} /></div><span className="small muted num">{p.completeness}%</span></td>
                <td className="num">{p.facts}</td>
                <td className="num">{p.people}</td>
                <td className="num">{p.suggested}</td>
                <td className="small">{p.modules.join(", ") || "–"}</td>
                <td className="num">v{p.version}</td>
                <td className="small">{p.updatedAt.toISOString().slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row small"><span className="muted">Renewal reminders run daily 07:45 (contracts with a notice date within 30 days).</span><RunJob id="persona.renewals" label="Run renewal check now" /></div>
    </main>
  );
}
