"use client";

import { useState, useTransition } from "react";
import { cancelCopy } from "@/config/cancel-copy";
import { cancelPending, cancelRunning } from "./order-actions";

/*
 * "Cancel order" on the order page (order loop B, 2026-12-26). It says what will happen before the customer confirms:
 * free (nothing paid), a full refund (24 hours after paying, nothing delivered) or a request a person answers.
 */
export type CancelWire = { kind: "free" | "refund" | "request"; refundEur: number; until: string | null; late: boolean; requested: boolean };

const REASONS = ["price", "timing", "fit", "competitor", "quality", "other"] as const;
const money = (n: number, lang: string) => new Intl.NumberFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { style: "currency", currency: "EUR" }).format(n);
const when = (iso: string | null, lang: string) => (iso ? new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "");

export function CancelBox({ target, id, c, lang }: { target: "order" | "project"; id: string; c: CancelWire; lang: string }) {
  const t = cancelCopy(lang);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(c.requested ? t.waiting : null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, go] = useTransition();
  if (done) return <p className="small muted" role="status" style={{ margin: 0 }}>{done}</p>;
  if (!open) return <button type="button" className="btn sm ghost" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}>{t.cancel}</button>;
  const what = c.kind === "free" ? t.free : c.kind === "refund" ? t.refund.replace("{amount}", money(c.refundEur, lang)).replace("{until}", when(c.until, lang)) : t.request;
  const submit = () =>
    go(async () => {
      setErr(null);
      const r = target === "order" ? await cancelPending(id, reason, note) : await cancelRunning(id, reason, note);
      if (!r.ok) return setErr(r.error);
      setDone(r.asked ? t.requested : t.cancelled);
      if (!r.asked) setTimeout(() => location.reload(), 1500);
    });
  return (
    <div className="stack small" style={{ borderTop: "1px solid var(--line, #e5e5e5)", paddingTop: 8 }}>
      <b>{t.why}</b>
      <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t.why}>
        <option value="">–</option>
        {REASONS.map((r) => <option key={r} value={r}>{t.reasons[r]}</option>)}
      </select>
      <textarea rows={2} placeholder={t.note} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
      <p style={{ margin: 0 }}>{what}{c.kind === "request" && c.late ? ` ${t.late}` : ""}</p>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn sm primary" disabled={busy || !reason} onClick={submit}>{c.kind === "request" ? t.confirmRequest : t.confirmFree}</button>
        <button type="button" className="btn sm" disabled={busy} onClick={() => setOpen(false)}>{t.keep}</button>
      </div>
      {err && <p className="small" role="alert" style={{ margin: 0, color: "var(--danger, #b42318)" }}>{err}</p>}
    </div>
  );
}
