import { getDb } from "@/db";
import { accessChoices } from "@/providers/app-access";
import { APP_STATUS, APPS_WATCH, appBoard, appTargets } from "@/server/custom-apps";
import { PageHead } from "@/ui/Shell";
import { changeStatus } from "./actions";
import { AppForm } from "./AppForm";

const tone: Record<string, string> = { live: "ok", testing: "info", building: "warn", paused: "gray", retired: "gray" };
const ago = (d: Date | null) => (d ? `${Math.max(0, Math.floor((Date.now() - d.getTime()) / 864e5))}d ago` : "never");

// My apps (Javad 2026-12-17): every dashboard, form, software and white-label app we deliver to one company, and the
// tools we give suppliers. The customer sees name, result and status; vendor, address and supplier stay here.
export default async function CockpitApps() {
  const db = getDb();
  const [rows, targets] = await Promise.all([appBoard(db), appTargets(db)]);
  const access = accessChoices();
  return (
    <main className="stack">
      <PageHead
        title="My apps"
        crumbs="Cockpit › Customers & partners"
        sub={`Custom-built and white-label apps shown in the customer's "My apps" and opened inside our portal through our own launch link (vendor and address never shown, so swapping the vendor is one edit here). Going live emails them once. Ops-watch flags testing > ${APPS_WATCH.testingDays} days and live apps unopened for ${APPS_WATCH.unusedDays} days.`}
      />
      <div className="card table-wrap"><table className="table"><thead><tr><th>App</th><th>For</th><th>Behind it</th><th>Status</th><th>Use</th><th /></tr></thead>
        <tbody>{rows.map((a) => (
          <tr key={a.id}>
            <td><b>{a.icon} {a.name}</b><div className="muted small">{a.kind} · {a.open === "frame" ? "inside portal" : "new tab"}{a.product ? ` · ${a.product}` : ""}{a.projectCode ? ` · ${a.projectCode}` : ""}</div></td>
            <td>{a.audience === "customer" ? <>Customer · <b>{a.company}</b></> : <>Supplier · <b>{a.partner}</b></>}{a.demo && <span className="badge gray">demo</span>}</td>
            <td className="small" style={{ maxWidth: 260, wordBreak: "break-all" }}>{a.vendor ?? "—"}{a.audience === "customer" && a.partner ? ` · run by ${a.partner}` : ""}<div className="muted">{a.access} · {a.url}</div></td>
            <td><span className={`badge ${tone[a.status] ?? "gray"}`}>{a.status}</span><div className="muted small">since {a.statusAt.toISOString().slice(0, 10)}</div></td>
            <td className="small">{a.opens} opens<div className="muted">last {ago(a.lastOpenedAt)}</div></td>
            <td>
              <div className="row" style={{ gap: 4 }}>
                <a className="btn sm" href={`/api/apps/${a.id}/open`} target="_blank" rel="noopener">Preview ↗</a>
                {APP_STATUS.filter((s) => s !== a.status).map((s) => <form key={s} action={changeStatus}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={s} /><button className={`btn sm ${s === "live" ? "ok" : ""}`}>{s}</button></form>)}
              </div>
              <details><summary className="small">Edit / swap vendor</summary><AppForm targets={targets} access={access} app={a} /></details>
            </td>
          </tr>
        ))}
          {!rows.length && <tr><td colSpan={6} className="muted">No apps yet. Add the first one below when a custom build or white-label service is ordered.</td></tr>}</tbody></table></div>
      <div className="card stack"><h3>Add an app</h3><AppForm targets={targets} access={access} /></div>
    </main>
  );
}
