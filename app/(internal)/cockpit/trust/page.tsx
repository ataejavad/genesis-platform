import { NDA_VERSION, TRUST } from "@/config/trust";
import { getDb } from "@/db";
import { companyRegistryFromEnv } from "@/providers/company-registry";
import { trustBoard } from "@/server/trust";
import { PageHead } from "@/ui/Shell";
import { ReviewRow } from "@/ui/trust/ReviewRow";

const tone: Record<string, string> = { verified: "ok", basic: "info", none: "gray" };

// Trust hub (Javad 2026-12-17): documents to read, and every company's and supplier's level and score.
export default async function CockpitTrust() {
  const board = await trustBoard(getDb());
  return (
    <main className="stack">
      <PageHead
        title="Trust hub"
        crumbs="Cockpit › Delivery"
        sub={`Layer 1: VAT (VIES, automatic) + register (LEI via ${companyRegistryFromEnv().provider}, or an uploaded extract) + insurance or DURC → basic / verified. Layer 2: score from real work (on time, ratings, complaints, payments; after ${TRUST.minEvents} events). Layer 5: one-click NDA per room (${NDA_VERSION}, template not yet reviewed by a lawyer). Promise: uploads read within ${TRUST.reviewHours} h (ops-watch). Nightly job trust.refresh expires and re-checks.`}
      />
      <h2>Documents to read ({board.pending.length})</h2>
      {board.pending.length === 0 ? <div className="card muted">Nothing waiting.</div> : (
        <div className="card table-wrap"><table className="table"><thead><tr><th>Who</th><th>Document</th><th>File</th><th>Decide</th></tr></thead>
          <tbody>{board.pending.map((p) => (
            <tr key={p.id}>
              <td><b>{p.who}</b><div className="muted small">{p.side} · sent {p.at.slice(0, 10)}</div></td>
              <td>{p.kind}{p.statedExpiry && <div className="muted small">says valid until {p.statedExpiry.slice(0, 10)}</div>}</td>
              <td>{p.file ? <a className="btn sm" href={`/api/trust/files/${p.id}`} target="_blank" rel="noopener">Open {p.file.name}</a> : "—"}</td>
              <td><ReviewRow id={p.id} statedExpiry={p.statedExpiry} /></td>
            </tr>
          ))}</tbody></table></div>
      )}
      <h2>Levels and scores ({board.profiles.length})</h2>
      <div className="card table-wrap"><table className="table"><thead><tr><th>Who</th><th>Level</th><th>Score</th><th>Parts</th><th>Public badge</th></tr></thead>
        <tbody>{board.profiles.map((p) => (
          <tr key={p.id}>
            <td><b>{p.who}</b><div className="muted small">{p.side}</div></td>
            <td><span className={`badge ${tone[p.level] ?? "gray"}`}>{p.level}</span>{p.since && <div className="muted small">since {p.since.slice(0, 10)}</div>}</td>
            <td>{p.score ?? "new"}</td>
            <td className="small">{p.parts.map((x) => `${x.key} ${x.value} (${x.n})`).join(" · ") || "—"}</td>
            <td>{p.side === "supplier" ? <span className="muted small">rooms only (white-label)</span> : p.public ? "yes" : "no"}</td>
          </tr>
        ))}</tbody></table></div>
    </main>
  );
}
