"use client";

import { useState, useTransition } from "react";
import { reviewTrustDoc } from "./actions";

/** Cockpit: read the uploaded document, then OK (with its expiry date) or not, with a note the company sees. */
export function ReviewRow({ id, statedExpiry }: { id: string; statedExpiry: string | null }) {
  const [exp, setExp] = useState(statedExpiry?.slice(0, 10) ?? "");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = (ok: boolean) => start(async () => { const r = await reviewTrustDoc(id, ok, exp, note); setMsg("error" in r ? `Error: ${r.error}` : ok ? "Accepted" : "Rejected"); });
  if (msg) return <span className="small">{msg}</span>;
  return (
    <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
      <input type="date" value={exp} onChange={(e) => setExp(e.target.value)} title="Valid until (empty = default for this kind)" />
      <input placeholder="Note to the company (shown on their page)" value={note} onChange={(e) => setNote(e.target.value)} style={{ minWidth: 220 }} />
      <button className="btn ok sm" disabled={pending} onClick={() => go(true)}>OK</button>
      <button className="btn bad sm" disabled={pending || !note.trim()} title="A note is required" onClick={() => go(false)}>Reject</button>
    </div>
  );
}
