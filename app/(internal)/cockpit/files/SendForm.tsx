"use client";

import { useActionState } from "react";
import { sendFile } from "./actions";

export function SendForm({ to }: { to: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState(sendFile, null);
  return (
    <form action={action} className="card stack">
      <b>Send a file into a chat</b>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <select name="to" required defaultValue="">
          <option value="" disabled>Customer or partner…</option>
          {to.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        <input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.md,.docx,.xlsx" />
      </div>
      <textarea name="note" rows={2} placeholder="A line for them (optional): what it is, what they should do" />
      <div className="row" style={{ gap: 8 }}>
        <button className="btn primary" disabled={pending}>Send</button>
        {state && <span className={`small ${state.ok ? "" : "bad"}`} role="status">{state.text}</span>}
      </div>
    </form>
  );
}
