"use client";

import { useState, useTransition } from "react";
import { trustCopy } from "@/config/trust-copy";
import type { trustPage } from "@/server/trust";
import { checkLeiNow, checkVatNow, setBadgePublic, uploadTrustDoc } from "./actions";

type Page = Awaited<ReturnType<typeof trustPage>>;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const STATE_CLASS: Record<string, string> = { ok: "ok", expiring: "warn", pending: "info", missing: "", failed: "bad", expired: "bad" };

/** The company's (or supplier's) own trust page: level, score with its parts, every check with its action. */
export function TrustPanel({ page, side, lang }: { page: Page; side: "customer" | "partner"; lang: string }) {
  const t = trustCopy(lang);
  const date = (s: string | null) => (s ? new Date(s).toLocaleDateString(lang === "fa" ? "fa-IR" : lang, { dateStyle: "medium" }) : "");
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const run = (key: string, f: () => Promise<{ ok?: boolean; error?: string }>) =>
    start(async () => {
      const r = await f();
      setMsg((m) => ({ ...m, [key]: r.error ? t.errors[r.error] ?? t.errors.failed : key.startsWith("doc") ? t.sent : t.done }));
    });
  const who = side === "partner" ? "partner" : "customer";

  return (
    <div className="stack trust-page">
      <div className="grid g2 trust-top">
        <div className={`card trust-level level-${page.level}`}>
          <div className="muted small">{t.title}</div>
          <h2 style={{ margin: "4px 0" }}>{page.level === "none" ? t.levels.none : t.badge[page.level]}</h2>
          {page.since && <div className="muted small">{fill(t.since, { date: date(page.since) })}</div>}
          <p className="small">{t.levelHelp[page.level]}</p>
        </div>
        <div className="card">
          <div className="muted small">{t.score}</div>
          {page.score != null ? <h2 style={{ margin: "4px 0" }}>{fill(t.scoreOf, { n: page.score })}</h2> : <p className="small">{fill(t.scoreNew, { n: page.minEvents })}</p>}
          <ul className="small trust-parts">
            {page.parts.map((p) => (
              <li key={p.key}>
                <span>{t.parts[p.key]?.[who] ?? p.key}</span>
                <span className="trust-bar" aria-hidden><span style={{ width: `${p.value}%` }} /></span>
                <b>{p.value}</b><span className="muted">{fill(t.events, { n: p.n })}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">{t.scoreHelp}</p>
        </div>
      </div>

      <h3>{t.checksTitle}</h3>
      {page.kinds.map((k) => (
        <div key={k.kind} className="card trust-check">
          <div className="row-between">
            <b>{t.kinds[k.kind]}</b>
            <span className={`badge ${page.level === "verified" && k.state === "missing" ? "gray" : STATE_CLASS[k.state]}`}>{t.states[k.state]}</span>
          </div>
          <p className="muted small">{t.kindHelp[k.kind]}</p>
          {(k.checkedAt || k.expiresAt) && (
            <p className="small">
              {k.checkedAt && fill(t.checkedOn, { date: date(k.checkedAt) })}
              {k.expiresAt && ` · ${fill(t.validUntil, { date: date(k.expiresAt) })}`}
              {k.found && ` · ${fill(t.found, { x: k.found })}`}
            </p>
          )}
          {k.note && <p className="small">💬 {k.note}</p>}
          {k.kind === "vat" && k.state !== "ok" && (
            <form className="trust-form" onSubmit={(e) => { e.preventDefault(); const vat = String(new FormData(e.currentTarget).get("vat") ?? ""); run("vat", () => checkVatNow(side, vat)); }}>
              <label className="field small">{t.vatLabel}<input name="vat" required minLength={4} placeholder="IT01234567890" /></label>
              <button className="btn primary sm" disabled={pending}>{t.vatBtn}</button>
            </form>
          )}
          {k.kind === "register" && k.state !== "ok" && k.state !== "pending" && (
            <form className="trust-form" onSubmit={(e) => { e.preventDefault(); const lei = String(new FormData(e.currentTarget).get("lei") ?? ""); run("lei", () => checkLeiNow(side, lei)); }}>
              <label className="field small">{t.leiLabel}<input name="lei" minLength={20} maxLength={24} placeholder="5493001KJTIIGC8Y1R12" /></label>
              <button className="btn sm" disabled={pending}>{t.leiBtn}</button>
              <span className="muted small">{t.or}</span>
            </form>
          )}
          {k.kind !== "vat" && k.state !== "ok" && k.state !== "pending" && (
            <form className="trust-form" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); fd.set("kind", k.kind); run(`doc-${k.kind}`, () => uploadTrustDoc(side, fd)); }}>
              <label className="field small">{t.uploadLabel}<input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg" /></label>
              <label className="field small trust-date">{t.expiryLabel}<input type="date" name="expiry" /></label>
              <button className="btn sm" disabled={pending}>{t.uploadBtn}</button>
            </form>
          )}
          {(msg[k.kind] || msg[`doc-${k.kind}`] || (k.kind === "register" && msg.lei)) && <p className="small">{msg[`doc-${k.kind}`] ?? msg[k.kind] ?? msg.lei}</p>}
        </div>
      ))}

      <div className="card">
        {/* suppliers stay white-label: their badge shows only inside rooms, never in public */}
        {side === "customer" && <label className="small trust-tick"><input type="checkbox" defaultChecked={page.public} disabled={pending} onChange={(e) => { const on = e.target.checked; run("public", () => setBadgePublic(side, on)); }} /> {t.publicLabel}</label>}
        <p className="muted small">{t.publicHelp}</p>
        <p className="small">{t.how}</p>
      </div>
    </div>
  );
}
