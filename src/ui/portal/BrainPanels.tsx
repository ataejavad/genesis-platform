"use client";

import { useActionState, useState, useTransition } from "react";
import { brainCopy } from "@/config/brain-copy";
import type { BrainResult, Connections } from "@/server/brain";
import * as partnerActions from "../partner/actions";
import * as portalActions from "./actions";

/*
 * Persona page pieces (2026-12-15): who may see each fact (4 levels) and the company's connected apps (Gmail, Slack,
 * a webhook out, the Persona API key). Same pieces for customers and partners; `side` picks the actions.
 */
type Side = "portal" | "partner";
const acts = (side: Side) => (side === "portal" ? portalActions : partnerActions);

export function VisibilitySelect({ id, value, lang, side }: { id: string; value: string; lang: string; side: Side }) {
  const c = brainCopy(lang).vis;
  const [v, setV] = useState(value);
  const [pending, start] = useTransition();
  return (
    <select aria-label={c.label} title={c.label} className="small vis" value={v} disabled={pending} onChange={(e) => { const next = e.target.value; start(async () => { if (await acts(side).setVisibility(id, next)) setV(next); }); }}>
      <option value="owner">🔒 {c.owner}</option>
      <option value="company">🏢 {c.company}</option>
      <option value="private">🤝 {c.private}</option>
      <option value="public">🌐 {c.public}</option>
    </select>
  );
}

function Secret({ r, lang }: { r: BrainResult; lang: string }) {
  if (!r) return null;
  if (!r.ok) return <span className="badge warn" role="status" style={{ whiteSpace: "normal" }}>{r.message}</span>;
  return r.secret ? <div className="stack" style={{ gap: 4 }}><div className="keybox">{r.secret}</div><span className="small muted">{brainCopy(lang).conn.keyOnce}</span></div> : null;
}

function Status({ row, lang }: { row: { status: string; label: string; lastSyncAt: Date | null; lastError: string | null } | null; lang: string }) {
  const c = brainCopy(lang).conn;
  if (!row) return null;
  return (
    <div className="small">
      <span className={`badge ${row.status === "connected" ? "ok" : "warn"}`}>{row.status === "connected" ? c.connected : c.error}</span> {row.label}
      <div className="muted">{c.lastSync}: {row.lastSyncAt ? new Date(row.lastSyncAt).toISOString().slice(0, 16).replace("T", " ") : c.never}{row.lastError ? ` · ${row.lastError}` : ""}</div>
    </div>
  );
}

export function ConnectionsPanel({ data, lang, side }: { data: Connections; lang: string; side: Side }) {
  const c = brainCopy(lang).conn;
  const a = acts(side);
  const [hook, hookAction, hookPending] = useActionState<BrainResult, FormData>(a.connectWebhook, null);
  const [key, setKey] = useState<BrainResult>(null);
  const [pending, start] = useTransition();
  const ret = side === "portal" ? "portal" : "partner";
  const app = (kind: "mailbox" | "team_chat", title: string, sub: string) => {
    const x = data[kind];
    const live = x.row && x.row.status !== "pending" ? x.row : null;
    return (
      <div className="card stack" style={{ gap: 6 }}>
        <b>{kind === "mailbox" ? "✉️" : "💬"} {title}</b>
        <span className="small muted">{sub}</span>
        <Status row={live} lang={lang} />
        {live ? (
          <button className="btn sm ghost" disabled={pending} onClick={() => start(async () => { await a.dropConnection(live.id); })}>{c.disconnect}</button>
        ) : x.ready ? (
          <a className="btn sm" href={`/api/brain/connect/${kind}/start?side=${ret}`}>{c.connect}</a>
        ) : <span className="small muted">⏳ {c.soon}</span>}
      </div>
    );
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="conn-grid">
        {app("mailbox", c.mailbox, c.mailboxSub)}
        {app("team_chat", c.teamChat, c.teamChatSub)}
        <div className="card stack" style={{ gap: 6 }}>
          <b>🔗 {c.webhook}</b>
          <span className="small muted">{c.webhookSub}</span>
          <Status row={data.webhook} lang={lang} />
          {data.webhook ? <button className="btn sm ghost" disabled={pending} onClick={() => start(async () => { await a.dropConnection(data.webhook!.id); })}>{c.disconnect}</button> : (
            <form action={hookAction} className="row" style={{ gap: 6 }}>
              <input name="url" type="url" required placeholder={c.urlPh} className="ltr grow" aria-label={c.webhook} />
              <button className="btn sm" disabled={hookPending}>{c.save}</button>
            </form>
          )}
          <Secret r={hook} lang={lang} />
        </div>
        <div className="card stack" style={{ gap: 6 }}>
          <b>🧩 {c.api}</b>
          <span className="small muted">{c.apiSub}</span>
          {data.keys.map((k) => (
            <div key={k.id} className="row small" style={{ gap: 6 }}>
              <span className="ltr">{k.prefix}…</span><span className="muted">{k.lastUsedAt ? new Date(k.lastUsedAt).toISOString().slice(0, 10) : c.never}</span><span className="spacer" />
              <button className="btn sm ghost" disabled={pending} onClick={() => start(async () => { await a.dropKey(k.id); })}>{c.revoke}</button>
            </div>
          ))}
          <button className="btn sm" disabled={pending} onClick={() => start(async () => setKey(await a.newPersonaKey()))}>{c.newKey}</button>
          <Secret r={key} lang={lang} />
          <span className="small muted ltr">GET · POST /api/v1/persona/brain</span>
        </div>
      </div>
      <p className="small muted" style={{ margin: 0 }}>{c.zapier} {c.privacy}</p>
    </div>
  );
}
