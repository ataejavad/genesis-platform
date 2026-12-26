"use client";

import { useState, useTransition } from "react";
import { vaultCopy } from "@/config/vault-copy";
import { giveAccessAction, removeAccessAction } from "./vault-actions";

export type VaultWire = { id: string; label: string; system: string; givenAt: string; revokedAt: string | null; revokedReason: string | null; views: { viewer: "supplier" | "team"; at: string }[] };

const fmt = (iso: string, lang: string) => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/**
 * Secure access (vault.ts): the access needs of an order get a small form instead of the chat; what was given shows
 * who looked when (the delivery team, never a name) and can be removed.
 */
export function VaultCard({ projectId, needs, given, lang }: { projectId: string; needs: string[]; given: VaultWire[]; lang: string }) {
  const t = vaultCopy(lang);
  const [busy, go] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [label, setLabel] = useState(needs[0] ?? "");
  if (!needs.length && !given.length) return null;
  const submit = (f: FormData) =>
    go(async () => {
      const r = await giveAccessAction({ projectId, label, system: String(f.get("system") ?? ""), username: String(f.get("username") ?? "") || undefined, secret: String(f.get("secret") ?? ""), note: String(f.get("note") ?? "") || undefined });
      setMsg(r.ok ? t.saved : r.error);
    });
  return (
    <div className="stack small" style={{ borderTop: "1px solid var(--line, #e5e5e5)", paddingTop: 8 }}>
      {needs.length > 0 && (
        <form action={submit} className="stack" style={{ gap: 6 }} autoComplete="off">
          <b>🔒 {t.title}</b>
          <span className="muted">{t.intro}</span>
          <label className="field">{t.need}<select value={label} onChange={(e) => setLabel(e.target.value)}>{needs.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="field">{t.system}<input name="system" required minLength={2} maxLength={80} placeholder={t.systemPh} /></label>
          <label className="field">{t.username}<input name="username" maxLength={200} autoComplete="off" /></label>
          <label className="field">{t.secret}<input name="secret" type="password" required maxLength={4000} autoComplete="new-password" /></label>
          <label className="field">{t.note}<input name="note" maxLength={500} placeholder={t.notePh} /></label>
          <span className="muted">{t.tip}</span>
          <button className="btn sm primary" disabled={busy}>{t.save}</button>
        </form>
      )}
      {given.length > 0 && (
        <div className="stack" style={{ gap: 4 }}>
          <b>{t.given}</b>
          {given.map((g) => (
            <div key={g.id} className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span>🔒 {g.system} <span className="muted">({g.label})</span></span>
              <span className="muted grow">
                {g.revokedAt ? (g.revokedReason === "customer" ? t.removed : t.ended) : g.views.length ? t.looked.replace("{who}", g.views[0].viewer === "supplier" ? t.team : t.us).replace("{date}", fmt(g.views[0].at, lang)) : t.notLooked}
              </span>
              {!g.revokedAt && <button type="button" className="btn sm" disabled={busy} onClick={() => go(async () => { const r = await removeAccessAction(g.id); setMsg(r.ok ? t.removed : r.error); })}>{t.remove}</button>}
            </div>
          ))}
        </div>
      )}
      {msg && <span className="badge" role="status">{msg}</span>}
    </div>
  );
}
