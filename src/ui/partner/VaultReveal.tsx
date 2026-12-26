"use client";

import { useState, useTransition } from "react";

type Shown = { username: string | null; secret: string; note: string | null };
export type RevealFn = (secretId: string) => Promise<({ ok: true } & Shown) | { ok: false; error: string }>;

/** Used by the supplier's work page and the cockpit project page. Logins the customer gave for this order (vault.ts). Shown only on click, each look is logged; nothing is kept in the page. */
export function VaultReveal({ items, t, reveal }: { items: { id: string; label: string; system: string }[]; t: { title: string; show: string; hide: string; logged: string }; reveal: RevealFn }) {
  const [open, setOpen] = useState<Record<string, Shown | string>>({});
  const [busy, go] = useTransition();
  if (!items.length) return null;
  return (
    <details open>
      <summary className="small">🔒 {t.title} ({items.length})</summary>
      <p className="small muted">{t.logged}</p>
      <ul className="small">
        {items.map((s) => {
          const v = open[s.id];
          return (
            <li key={s.id}>
              <b>{s.system}</b> <span className="muted">({s.label})</span>{" "}
              {v ? (
                <button type="button" className="btn sm" onClick={() => setOpen(({ [s.id]: _, ...rest }) => rest)}>{t.hide}</button>
              ) : (
                <button type="button" className="btn sm" disabled={busy} onClick={() => go(async () => { const r = await reveal(s.id); setOpen((o) => ({ ...o, [s.id]: r.ok ? { username: r.username, secret: r.secret, note: r.note } : r.error })); })}>{t.show}</button>
              )}
              {typeof v === "string" && <div className="badge">{v}</div>}
              {v && typeof v !== "string" && (
                <div className="callout" style={{ fontFamily: "monospace", userSelect: "all" }}>
                  {v.username && <div>{v.username}</div>}
                  <div>{v.secret}</div>
                  {v.note && <div style={{ fontFamily: "inherit" }}>{v.note}</div>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
