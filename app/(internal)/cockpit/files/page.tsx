import { getDb } from "@/db";
import { inboundFiles, recipients } from "@/server/workspace";
import { PageHead } from "@/ui/Shell";
import { seen } from "./actions";
import { SendForm } from "./SendForm";

const kb = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// Chat workspace files (2026-12-15): what customers and partners dropped into their chat, and files we send them.
export default async function WorkspaceFiles() {
  const db = getDb();
  const [rows, to] = await Promise.all([inboundFiles(db), recipients(db)]);
  return (
    <main className="stack">
      <PageHead title="Workspace files" crumbs="Cockpit › Customers & partners" sub="Every file that goes through the customer and partner chats. Files they send us wait for an answer within one working day (Telegram tells you at once, ops-watch after 24h). Files we send appear in their chat and they get an email." />
      <SendForm to={to} />
      <div className="card table-wrap"><table className="table"><thead><tr><th>When</th><th>From / to</th><th>File</th><th>Note</th><th>Way</th><th /></tr></thead>
        <tbody>{rows.map((f) => (
          <tr key={f.id} style={{ opacity: f.direction === "in" && f.seenAt ? 0.6 : 1 }}>
            <td className="small">{f.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
            <td><b>{f.from}</b> <span className="muted small">{f.side}</span>{f.demo && <span className="badge gray">demo</span>}</td>
            <td><a href={f.href} target="_blank" rel="noopener">{f.name}</a> <span className="muted small">{kb(f.size)}</span></td>
            <td className="small" style={{ maxWidth: 280 }}>{f.note}</td>
            <td>{f.direction === "in" ? <span className="badge warn">they sent</span> : <span className="badge">we sent{f.seenAt ? " · opened" : ""}</span>}</td>
            <td>{f.direction === "in" && !f.seenAt ? <form action={seen}><input type="hidden" name="id" value={f.id} /><button className="btn sm ok">Seen</button></form> : null}</td>
          </tr>
        ))}
          {!rows.length && <tr><td colSpan={6} className="muted">No files yet.</td></tr>}</tbody></table></div>
    </main>
  );
}
