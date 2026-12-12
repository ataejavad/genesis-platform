import { getDb } from "@/db";
import { FLAG_HELP, PRODUCTIZE_AT, type Flag } from "@/lib/custom-fit";
import { pick, products } from "@/mock/site";
import { listCustomRequests, productizeCandidates } from "@/server/custom-requests";
import { PageHead } from "@/ui/Shell";
import { answer, close, productized } from "./actions";

export const dynamic = "force-dynamic";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const VERDICT: Record<string, string> = { fit: "ok", review: "warn", outside: "gray" };

// "A dedicated solution for your company" (Javad 2026-12-12): problems we do not list. Promise: an answer within one
// working day (ops-watch flags it after that). Three possible answers, emailed in the company's language.
export default async function CustomCockpit() {
  const db = getDb();
  const [rows, patterns] = await Promise.all([listCustomRequests(db), productizeCandidates(db)]);
  const open = rows.filter((r) => !r.answeredAt);
  const late = open.filter((r) => r.dueAt < new Date()).length;
  const won = rows.filter((r) => r.status === "won").length;
  return (
    <main>
      <PageHead title="Dedicated requests" crumbs="Cockpit › Growth" sub="Problems companies describe on /transformation#custom, the solutions page and the site chat. The filter only suggests; you answer within one working day: a paid diagnosis at a fixed price (credited to the project), a listed solution that covers it, or an honest decline. The email goes out in the company's language. Three similar requests = make it a catalogue product." />
      <section className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card stat"><div className="label">Waiting for your answer</div><div className="value">{open.length}</div><div className="muted small">{late} past 1 working day</div></div>
        <div className="card stat"><div className="label">Diagnoses offered</div><div className="value">{rows.filter((r) => r.status === "diagnosis" || (r.diagnosisEur !== null && r.status === "won")).length}</div></div>
        <div className="card stat"><div className="label">Won</div><div className="value">{won}</div></div>
        <div className="card stat"><div className="label">Product candidates</div><div className="value">{patterns.length}</div><div className="muted small">{PRODUCTIZE_AT}+ similar requests</div></div>
      </section>

      <section className="card" id="patterns" style={{ marginBottom: 18 }}>
        <b>Patterns → catalogue products</b>
        <p className="muted small">Same area, first result and trade. Build the service package (Cockpit › Marketplace catalogue), then mark it done with its slug; or mark it done without a slug if you decide against it.</p>
        {patterns.length ? (
          <table className="small" style={{ width: "100%", marginTop: 8 }}>
            <thead><tr><th align="left">Trade</th><th align="left">Area → result</th><th align="left">Requests</th><th align="left">Won</th><th align="left">Last</th><th /></tr></thead>
            <tbody>
              {patterns.map((p) => (
                <tr key={p.pattern}>
                  <td>{p.industry}</td><td>{p.area} → {p.outcome}</td><td>{p.n}</td><td>{p.won}</td><td>{when(new Date(p.last))}</td>
                  <td>
                    <form action={productized} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="pattern" value={p.pattern} />
                      <input name="slug" placeholder="package slug (optional)" style={{ width: 170 }} />
                      <button className="btn sm">Mark done</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted small">None yet.</p>}
      </section>

      <section className="card">
        <b>Requests</b>
        {rows.length ? (
          <div style={{ display: "grid", gap: 12, marginTop: 10 }}>
            {rows.map((r) => (
              <div key={r.id} className="card" style={{ boxShadow: "none" }}>
                <div className="row small" style={{ gap: 8, flexWrap: "wrap" }}>
                  <b>{r.company ?? "—"}</b>
                  <span className="muted">{r.email ?? "(email removed)"} · {r.locale} · {when(r.createdAt)}</span>
                  <span className="badge">{r.industry === "other" ? `other: ${r.industryText ?? "?"}` : r.industry} · {r.country}</span>
                  <span className="badge">{r.area} → {r.outcome}</span>
                  <span className="badge gray">{r.size} people · {r.timing}</span>
                  <span className={`badge ${VERDICT[r.verdict] ?? ""}`}>filter: {r.verdict}</span>
                  <span className="badge">{r.status}</span>
                  {!r.answeredAt && r.dueAt < new Date() && <span className="badge warn">late</span>}
                </div>
                <p style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{r.problem}</p>
                {r.flags.length > 0 && <ul className="small muted" style={{ margin: "0 0 8px" }}>{r.flags.map((f) => <li key={f}><b>{f}</b>: {FLAG_HELP[f as Flag] ?? f}</li>)}</ul>}
                {r.matchSlug && <p className="small">Listed solution that may cover it: <b>{r.matchSlug}</b></p>}
                {r.answeredAt ? (
                  <>
                    <details className="small"><summary>Our answer ({when(r.answeredAt)}{r.diagnosisEur !== null ? `, diagnosis €${r.diagnosisEur}` : ""})</summary><p style={{ whiteSpace: "pre-wrap" }}>{r.reply}</p></details>
                    {!["won", "closed", "declined"].includes(r.status) && (
                      <form action={close} className="row" style={{ gap: 6, marginTop: 6 }}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="btn sm primary" name="outcome" value="won">Became a customer</button>
                        <button className="btn sm" name="outcome" value="closed">Close</button>
                      </form>
                    )}
                  </>
                ) : (
                  <form action={answer} className="row" style={{ gap: 6, flexWrap: "wrap", alignItems: "flex-end" }}>
                    <input type="hidden" name="id" value={r.id} />
                    <label className="small">Diagnosis price €<br /><input name="price" type="number" min={0} step={50} style={{ width: 110 }} /></label>
                    <label className="small">Listed solution<br />
                      <select name="slug" defaultValue={r.matchSlug ?? ""}>
                        <option value="">—</option>
                        {products.map((p) => <option key={p.slug} value={p.slug}>{pick(p.name, "en")}</option>)}
                      </select>
                    </label>
                    <label className="small" style={{ flex: "1 1 260px" }}>Note added to the email (their language)<br /><input name="note" style={{ width: "100%" }} /></label>
                    <button className="btn sm primary" name="decision" value="diagnosis">Offer diagnosis</button>
                    <button className="btn sm" name="decision" value="matched">Send listed solution</button>
                    <button className="btn sm" name="decision" value="declined">Decline</button>
                  </form>
                )}
              </div>
            ))}
          </div>
        ) : <p className="muted small">No requests yet.</p>}
      </section>
    </main>
  );
}
