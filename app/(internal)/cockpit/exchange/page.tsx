import { getDb } from "@/db";
import { pickLang } from "@/lib/exchange-rules";
import { exchangeBoard } from "@/server/exchange";
import { PageHead } from "@/ui/Shell";
import { introducedForm, saveAreaForm } from "./actions";

export const dynamic = "force-dynamic";

// Two doors (Javad 2026-12-25): every need and offer posted through the chat, the matches and their answers, and the
// areas (data rows: questions, words, open, outside search). B2B today; B2C later = rows with another audience.
export default async function CockpitExchange() {
  const b = await exchangeBoard(getDb());
  const title = (id: string) => b.posts.find((p) => p.id === id)?.title ?? id.slice(0, 8);
  return (
    <main className="stack">
      <PageHead
        title="Two doors"
        crumbs="Cockpit › Customers & partners"
        sub="&quot;I need something&quot; / &quot;I have something to offer&quot; on the home page and in both dashboards. The chat asks each area's own questions, matches inside the platform, and connects two companies only after both say yes. A customer's need also runs as a mission. Posts ask &quot;still needed?&quot; before they end after 30 days. Counts leave out demo records."
      />
      <div className="grid g4">
        {[["Open needs", b.kpi.needs], ["Open offers", b.kpi.offers], ["Posted this week", b.kpi.thisWeek], ["Matches waiting", b.kpi.waiting], ["Connected", b.kpi.connected]].map(([k, v]) => (
          <div key={String(k)} className="card"><div className="muted small">{k}</div><div style={{ fontSize: 28, fontWeight: 800 }}>{v}</div></div>
        ))}
      </div>

      <div className="card table-wrap"><h3 style={{ marginTop: 0 }}>Posts</h3><table className="table"><thead><tr><th>Need / offer</th><th>Area</th><th>From</th><th>Status</th><th>Ends</th></tr></thead>
        <tbody>{b.posts.map((p) => (
          <tr key={p.id}>
            <td><span className="badge">{p.kind}</span> <b>{p.title}</b>{p.demo && <span className="badge gray">demo</span>}<div className="muted small">{Object.values(p.details).join(" · ")}</div></td>
            <td className="small">{p.area}</td>
            <td className="small">{p.source}{p.country ? ` · ${p.country}` : ""}{p.missionId ? " · mission" : ""}</td>
            <td><span className="badge gray">{p.status}</span></td>
            <td className="small">{p.expiresAt.toISOString().slice(0, 10)}</td>
          </tr>
        ))}{!b.posts.length && <tr><td colSpan={5} className="muted">Nothing posted yet.</td></tr>}</tbody></table></div>

      <div className="card table-wrap"><h3 style={{ marginTop: 0 }}>Matches</h3><table className="table"><thead><tr><th>Need ↔ offer</th><th>Fit</th><th>Answers</th><th>Status</th><th /></tr></thead>
        <tbody>{b.intros.map((i) => (
          <tr key={i.id}>
            <td className="small"><b>{title(i.needId)}</b> ↔ {title(i.offerId)}<div className="muted">{i.why.join(", ")}</div></td>
            <td>{i.fit}%</td>
            <td className="small">need: {i.needAnswer ?? "—"} · offer: {i.offerAnswer ?? "—"}</td>
            <td><span className={`badge ${i.status === "connected" ? "ok" : "gray"}`}>{i.status}</span></td>
            <td>{i.status === "connected" && !i.roomId && (
              <form action={introducedForm} className="row" style={{ gap: 6 }}><input type="hidden" name="id" value={i.id} /><input name="note" placeholder="How we introduced them" required /><button className="btn sm">Done</button></form>
            )}</td>
          </tr>
        ))}{!b.intros.length && <tr><td colSpan={5} className="muted">No matches yet.</td></tr>}</tbody></table></div>

      <div className="card stack"><h3 style={{ marginTop: 0 }}>Areas</h3>
        <p className="muted small">Outside search lets the matching agent look beyond the platform (outside contacts are always drafts for your approval). Keep it off where a licence, platform rules or consent law apply (property, staffing, finance). Questions: at most 4 per door are asked; a question with &quot;from&quot; is answered from the company&apos;s Persona when known.</p>
        {b.areas.map((a) => (
          <details key={a.slug} className="card">
            <summary><b>{pickLang(a.name, "en")}</b> <span className="muted small">{a.slug} · {a.audience}</span> <span className={`badge ${a.open ? "ok" : "gray"}`}>{a.open ? "open" : "closed"}</span> <span className={`badge ${a.outsideSearch ? "ok" : "gray"}`}>{a.outsideSearch ? "outside search on" : "inside only"}</span></summary>
            <form action={saveAreaForm} className="stack" style={{ marginTop: 10 }}>
              <input type="hidden" name="slug" value={a.slug} />
              <label className="row" style={{ gap: 8 }}><input type="checkbox" name="open" defaultChecked={a.open} /> Open for posts</label>
              <label className="row" style={{ gap: 8 }}><input type="checkbox" name="outsideSearch" defaultChecked={a.outsideSearch} /> Outside search allowed</label>
              <label htmlFor={`kw-${a.slug}`}>Words that point to this area (comma separated)</label>
              <textarea id={`kw-${a.slug}`} name="keywords" rows={2} defaultValue={a.keywords.join(", ")} />
              <label htmlFor={`q-${a.slug}`}>Questions (JSON)</label>
              <textarea id={`q-${a.slug}`} name="questions" rows={8} className="mono small" defaultValue={JSON.stringify(a.questions, null, 1)} />
              <button className="btn primary">Save area</button>
            </form>
          </details>
        ))}
      </div>
    </main>
  );
}
