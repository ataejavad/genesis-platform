"use client";

import { useState, useTransition } from "react";
import { agentBuyCopy } from "@/config/agent-buy-copy";
import { confirmAgent, declineAgent, dropBuyKey, newBuyKey } from "./agent-buy-actions";

/* Buying agents (order loop C, 2026-12-26): the key form and the orders a person confirms. */

const money = (n: number, lang: string) => new Intl.NumberFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

export type KeyWire = { id: string; name: string; prefix: string; perOrderEur: number | null; perMonthEur: number | null; webhookUrl: string | null; revoked: boolean };
export type LogWire = { id: string; type: string; status: string; at: string; error: string | null };

export function BuyKeys({ keys, log, lang }: { keys: KeyWire[]; log: LogWire[]; lang: string }) {
  const t = agentBuyCopy(lang);
  const [busy, go] = useTransition();
  const [f, setF] = useState({ name: "", perOrderEur: 500, perMonthEur: 2000, webhookUrl: "" });
  const [made, setMade] = useState<{ key: string; secret: string | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const create = () =>
    go(async () => {
      setErr(null);
      const r = await newBuyKey(f);
      if (!r.ok) return setErr(r.error);
      setMade({ key: r.key!, secret: r.secret ?? null });
    });
  return (
    <section className="card stack" id="buy-keys">
      <h3 style={{ margin: 0 }}>🛒 {t.title}</h3>
      <p className="small muted" style={{ margin: 0 }}>{t.intro}</p>
      {made ? (
        <div className="callout stack small">
          <b>{t.shownOnce}</b>
          <code className="ltr" style={{ wordBreak: "break-all" }}>{made.key}</code>
          {made.secret && (<><b>{t.secret}</b><code className="ltr" style={{ wordBreak: "break-all" }}>{made.secret}</code></>)}
          <span className="muted ltr">{t.docs}</span>
        </div>
      ) : (
        <div className="stack small">
          <label className="field">{t.name}<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></label>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label className="field">{t.perOrder}<input type="number" min={1} value={f.perOrderEur} onChange={(e) => setF({ ...f, perOrderEur: Number(e.target.value) })} /></label>
            <label className="field">{t.perMonth}<input type="number" min={1} value={f.perMonthEur} onChange={(e) => setF({ ...f, perMonthEur: Number(e.target.value) })} /></label>
          </div>
          <label className="field">{t.webhook}<input dir="ltr" placeholder="https://" value={f.webhookUrl} onChange={(e) => setF({ ...f, webhookUrl: e.target.value })} /></label>
          <span className="muted">{t.webhookHint}</span>
          <button type="button" className="btn sm primary" style={{ alignSelf: "flex-start" }} disabled={busy || f.name.trim().length < 2} onClick={create}>{t.create}</button>
          {err && <p role="alert" style={{ margin: 0, color: "var(--danger, #b42318)" }}>{err}</p>}
        </div>
      )}
      {keys.length > 0 && (
        <div className="stack small">
          <b>{t.keys}</b>
          <div className="list">{keys.map((k) => (
            <div key={k.id} className="item" style={{ gap: 8, flexWrap: "wrap" }}>
              <b className="grow">{k.name.replace(/^buy:/, "")} <span className="muted ltr">{k.prefix}…</span></b>
              <span className="muted">{t.caps.replace("{order}", money(k.perOrderEur ?? 0, lang)).replace("{month}", money(k.perMonthEur ?? 0, lang))}</span>
              {k.revoked ? <span className="badge">{t.revoked}</span> : <button type="button" className="btn sm" disabled={busy} onClick={() => go(async () => { await dropBuyKey(k.id); location.reload(); })}>{t.revoke}</button>}
            </div>
          ))}</div>
          <b>{t.log}</b>
          {log.length ? <div className="list">{log.map((l) => <div key={l.id} className="item ltr"><span className={`badge ${l.status === "sent" ? "ok" : l.status === "failed" ? "warn" : ""}`}>{l.status}</span><span className="grow">{l.type}</span><span className="muted">{new Date(l.at).toLocaleString()}{l.error ? ` · ${l.error}` : ""}</span></div>)}</div> : <span className="muted">{t.logEmpty}</span>}
        </div>
      )}
    </section>
  );
}

export type PendingWire = { id: string; title: string; note: string | null; setupEur: number; monthlyEur: number; key: string };

export function AgentOrders({ data, lang }: { data: PendingWire[]; lang: string }) {
  const t = agentBuyCopy(lang);
  const [busy, go] = useTransition();
  const [done, setDone] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  if (!data.length) return null;
  const act = (id: string, fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    go(async () => {
      setErr(null);
      const r = await fn();
      if (!r.ok) return setErr(r.error ?? "error");
      setDone((d) => ({ ...d, [id]: msg }));
    });
  return (
    <section className="card stack" id="agent-orders" style={{ borderColor: "var(--warn)" }}>
      <h3 style={{ margin: 0 }}>🤖 {t.pendingTitle}</h3>
      <p className="small muted" style={{ margin: 0 }}>{t.pendingIntro}</p>
      <div className="list">{data.map((o) => (
        <div key={o.id} className="item" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="grow">
            <b>{o.title}</b> · {money(o.setupEur, lang)}{o.monthlyEur > 0 ? ` + ${t.perMonthShort.replace("{amount}", money(o.monthlyEur, lang))}` : ""}
            <div className="small muted">{t.by.replace("{key}", o.key.replace(/^buy:/, ""))}{o.note ? ` · “${o.note}”` : ""}</div>
          </div>
          {done[o.id] ? <span className="small" role="status">{done[o.id]}</span> : (
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn sm primary" disabled={busy} onClick={() => act(o.id, () => confirmAgent(o.id), t.confirmed)}>{t.confirm}</button>
              <button type="button" className="btn sm" disabled={busy} onClick={() => act(o.id, () => declineAgent(o.id), t.declined)}>{t.decline}</button>
            </div>
          )}
        </div>
      ))}</div>
      {err && <p className="small" role="alert" style={{ margin: 0, color: "var(--danger, #b42318)" }}>{err}</p>}
    </section>
  );
}
