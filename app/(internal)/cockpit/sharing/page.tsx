import { areaName } from "@/config/persona-modules";
import { getDb } from "@/db";
import { SHARE_AREAS, sharingBoard } from "@/server/sharing";
import { PageHead } from "@/ui/Shell";
import { PlatformForm } from "./PlatformForm";

// One profile, shared with consent (Javad 2026-12-17): providers are rows here, never code. The team sees counts only:
// what a company shared and with whom stays in that company's portal.
export default async function CockpitSharing() {
  const { rows, named } = await sharingBoard(getDb());
  const areas = SHARE_AREAS.map((a) => ({ id: a, name: areaName(a, "en") }));
  return (
    <main className="stack">
      <PageHead
        title="Data sharing"
        crumbs="Cockpit › Customers & partners"
        sub="Companies give an outside provider (finance firm, bank, insurer …) read-only access to the part of their Persona it needs, through one private link (page + JSON), until a date, revocable, every opening logged and the first one emailed to them. List common providers here so companies can pick them with the usual scope pre-ticked. Counts only: grant contents stay with the company."
      />
      <div className="card table-wrap"><table className="table"><thead><tr><th>Provider</th><th>Usually needs</th><th>Status</th><th>Access given</th><th /></tr></thead>
        <tbody>{rows.map((p) => (
          <tr key={p.id}>
            <td><b>{p.name}</b><div className="muted small">{p.kind}{p.country ? ` · ${p.country}` : " · international"}{p.website ? ` · ${p.website}` : ""}</div>{p.note && <div className="muted small">{p.note}</div>}</td>
            <td className="small">{p.fields.length} details · {p.docs.length} documents · {p.areas.length} Persona areas</td>
            <td><span className={`badge ${p.status === "listed" ? "ok" : "gray"}`}>{p.status}</span></td>
            <td className="small">{p.grants} given<div className="muted">{p.active} open now</div></td>
            <td><details><summary className="small">Edit</summary><PlatformForm row={p} areas={areas} /></details></td>
          </tr>
        ))}
          {!rows.length && <tr><td colSpan={5} className="muted">No listed providers yet. Companies can still name their own.</td></tr>}</tbody></table></div>
      {named.length > 0 && (
        <div className="card"><h3 style={{ marginTop: 0 }}>Providers companies named themselves</h3><p className="muted small">Seen by that company only. When the same one shows up often, list it above.</p>
          <ul className="small">{named.map((n) => <li key={`${n.name}-${n.kind}`}>{n.name} · {n.kind} · {n.n}×</li>)}</ul></div>
      )}
      <div className="card stack"><h3>Add a provider</h3><PlatformForm areas={areas} /></div>
    </main>
  );
}
