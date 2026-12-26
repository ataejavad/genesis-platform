"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { orderLoopCopy } from "@/config/order-loop-copy";
import type { customerLoop } from "@/server/order-loop";
import { decide } from "./actions";
import { askUpdate, moreTime, rate } from "./order-actions";
import { VaultCard, type VaultWire } from "./VaultCard";
import { CancelBox, type CancelWire } from "./CancelBox";

/*
 * One card per order (order loop 2026-12-26, pattern of Fiverr's order page): the status, a line of steps, the next
 * step with its date, and only the buttons that fit this moment.
 */
type Order = Awaited<ReturnType<typeof customerLoop>>[number];
type Wire = Omit<Order, "startedAt" | "dueAt" | "closedAt" | "review"> & { startedAt: string; dueAt: string; closedAt: string | null; review: (Omit<NonNullable<Order["review"]>, "autoOn"> & { autoOn: string | null }) | null; cancel?: CancelWire | null };

const ORDER = ["paid", "needs_input", "team", "in_progress", "in_review", "completed"] as const;
const POS: Record<string, number> = { paid: 0, needs_input: 1, team: 2, in_progress: 3, in_review: 4, in_revision: 3, completed: 5, monthly: 6 };

const fmt = (iso: string | null, lang: string) => (iso ? new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "medium" }).format(new Date(iso)) : "");
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export function OrderLoop({ data, lang, vault = {}, accessNeeds = {} }: { data: Wire[]; lang: string; vault?: Record<string, VaultWire[]>; accessNeeds?: Record<string, string[]> }) {
  const t = orderLoopCopy(lang);
  if (!data.length) return null;
  return (
    <section className="stack">
      <h2 style={{ margin: 0 }}>{t.title}</h2>
      {data.map((o) => <OrderCard key={o.id} o={o} lang={lang} vault={vault[o.id] ?? []} accessNeeds={accessNeeds[o.id] ?? []} />)}
    </section>
  );
}

function OrderCard({ o, lang, vault, accessNeeds }: { o: Wire; lang: string; vault: VaultWire[]; accessNeeds: string[] }) {
  const t = orderLoopCopy(lang);
  const [busy, go] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [autoOn, setAutoOn] = useState(o.review?.autoOn ?? null);
  const [extended, setExtended] = useState(o.review?.extended ?? false);
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState("");
  const [pub, setPub] = useState(false);
  const [changes, setChanges] = useState(false);
  const [rated, setRated] = useState(o.rated);
  const steps: readonly (keyof typeof t.steps)[] = o.stage === "monthly" ? [...ORDER, "monthly"] : ORDER;
  const at = POS[o.stage] ?? 0;
  const act = (fn: () => Promise<{ ok: boolean; error?: string } & Record<string, unknown>>, ok: (r: Record<string, unknown>) => void) =>
    go(async () => {
      const r = await fn();
      if (r.ok) ok(r);
      else setMsg(String(r.error ?? ""));
    });
  return (
    <article className="card stack" id={`rate-${o.id}`}>
      <div className="row" style={{ flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <b className="grow">{o.code} · {o.title}</b>
        <span className="badge">{t.stage[o.stage]}</span>
        {o.late && <span className="badge warn">{t.late}</span>}
        {o.complaint && <span className="badge warn">{t.complaint}</span>}
      </div>
      <ol className="row small" style={{ listStyle: "none", padding: 0, margin: 0, gap: 6, flexWrap: "wrap" }} aria-label={t.stage[o.stage]}>
        {steps.map((s, i) => (
          <li key={s} className={i === at ? "" : "muted"} style={{ fontWeight: i === at ? 600 : 400 }}>
            {i < at ? "✓" : i === at ? "●" : "○"} {t.steps[s]}{i < steps.length - 1 ? " ›" : ""}
          </li>
        ))}
      </ol>
      {!["completed", "monthly", "in_review"].includes(o.stage) && (
        <p className="small" style={{ margin: 0 }}>
          {o.total > 0 && <span className="muted">{fill(t.progress, { done: o.done, total: o.total })} · </span>}
          {o.next && <>{t.next}: <b>{o.next}</b> {t.due} {fmt(o.dueAt, lang)}</>}
        </p>
      )}
      {o.stage === "needs_input" && o.needs.length > 0 && (
        <div className="stack small">
          <b>{t.needs}:</b>
          <ul style={{ margin: 0 }}>{o.needs.map((n) => <li key={n}>{n}</li>)}</ul>
          <Link className="btn sm primary" href="/portal">{t.giveNeeds}</Link>
        </div>
      )}
      {(o.stage === "needs_input" ? accessNeeds.length > 0 : false) || vault.length > 0 ? <VaultCard projectId={o.id} needs={o.stage === "needs_input" ? accessNeeds : []} given={vault} lang={lang} /> : null}
      {o.review && (
        <div className="stack small">
          <b>{t.handover}: {o.review.title}{o.review.round > 0 ? ` (${fill(t.round, { n: o.review.round + 1 })})` : ""}</b>
          <ul style={{ margin: 0 }}>{o.review.handover.map((h, i) => <li key={i}>{h.title}{h.note ? `: ${h.note}` : ""}</li>)}</ul>
          {o.roomId && <Link href={`/portal/rooms/${o.roomId}`}>{t.filesInRoom}</Link>}
          {autoOn && <span className="muted">{fill(extended ? t.moreTimeDone : t.autoOn, { date: fmt(autoOn, lang) })}</span>}
          {o.review.approvalId && !changes && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, margin: 0 }}>{t.stars}
                <select style={{ width: "auto", padding: "4px 8px" }} value={stars} onChange={(e) => setStars(Number(e.target.value))}><option value={0}>–</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select>
              </label>
              <button className="btn sm primary" disabled={busy} onClick={() => act(() => decide(o.review!.approvalId!, "approved", undefined, stars || undefined), () => location.reload())}>{t.approve}</button>
              <button className="btn sm" disabled={busy} onClick={() => setChanges(true)}>{t.changes}</button>
              {!extended && <button className="btn sm" disabled={busy} onClick={() => act(() => moreTime(o.review!.milestoneId), (r) => { setAutoOn(String(r.autoOn)); setExtended(true); })}>{t.moreTime}</button>}
            </div>
          )}
          {changes && o.review.approvalId && (
            <div className="stack">
              <textarea rows={3} placeholder={t.changesNote} value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn sm primary" disabled={busy || !note.trim()} onClick={() => act(() => decide(o.review!.approvalId!, "changes", note), () => location.reload())}>{t.changes}</button>
            </div>
          )}
        </div>
      )}
      {["team", "in_progress", "in_revision"].includes(o.stage) && (
        <div className="row small" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button className="btn sm" disabled={busy} onClick={() => act(() => askUpdate(o.id), (r) => setMsg(r.asked ? t.updateAsked : t.updateShown))}>{t.askUpdate}</button>
          {o.roomId && <Link href={`/portal/rooms/${o.roomId}`}>{t.room}</Link>}
        </div>
      )}
      {(o.stage === "completed" || o.stage === "monthly") && !rated && (
        <div className="stack small">
          <b>{t.rateTitle}</b>
          <div className="row" style={{ gap: 4 }} role="radiogroup" aria-label={t.rateTitle}>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} className={`btn sm${stars >= n ? " primary" : ""}`} onClick={() => setStars(n)}>{n}</button>)}
          </div>
          <textarea rows={2} placeholder={t.rateNote} value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /> {t.ratePublic}</label>
          <button className="btn sm primary" disabled={busy || !stars} onClick={() => act(() => rate(o.id, stars, note, pub), () => setRated(true))}>{t.rateSend}</button>
        </div>
      )}
      {(o.stage === "completed" || o.stage === "monthly") && rated && <p className="small muted" style={{ margin: 0 }}>{t.rated}</p>}
      {msg && <p className="small" role="status" style={{ margin: 0 }}>{msg}</p>}
      {o.cancel && <CancelBox target="project" id={o.id} c={o.cancel} lang={lang} />}
    </article>
  );
}
