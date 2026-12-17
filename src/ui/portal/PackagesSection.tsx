"use client";

import { useState, useTransition } from "react";
import { offeringsCopy } from "@/config/offerings-copy";
import type { OfferingView } from "@/server/offerings";
import * as partnerActions from "../partner/actions";
import * as portalActions from "./actions";

/*
 * "Your packages" on the Persona's Face tab (2026-12-17): the company's offers as package cards, made from its Persona
 * (one button) or written here, completed in the chat or in the card, and confirmed one by one by the company itself.
 */
type Side = "portal" | "partner";
type Row = Pick<OfferingView, "id" | "title" | "includes" | "outcome" | "forWhom" | "priceModel" | "priceEur" | "deliveryDays" | "status" | "missing"> & { public?: boolean } & { item: { status: string; note: string | null } | null };

export function PackagesSection({ rows, lang, side, supplier }: { rows: Row[]; lang: string; side: Side; supplier: boolean }) {
  const c = offeringsCopy(lang);
  const a = side === "portal" ? portalActions : partnerActions;
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const chat = side === "portal" ? "/portal" : "/partner";
  const statusOf = (r: Row) => (r.item ? (r.item.status === "draft" ? "review" : r.item.status) : r.status);
  return (
    <section id="packages" className="stack" style={{ gap: 10 }}>
      <h2>📦 {c.section.title}</h2>
      <p className="small muted" style={{ margin: 0 }}>{supplier ? c.section.supplier : c.section.customer}</p>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" disabled={pending} onClick={() => start(async () => { const n = await a.makePackages(); setMsg(n ? c.section.made.replace("{n}", String(n)) : c.section.nothing); })}>✦ {c.section.make}</button>
        <a className="btn ghost" href={`${chat}?ask=packages`}>💬 {c.section.chat}</a>
        <button className="btn ghost" onClick={() => setAdding((x) => !x)}>＋ {c.card.addNew}</button>
      </div>
      {msg && <div className="callout small" role="status">{msg}</div>}
      {adding && <Editor lang={lang} side={side} supplier={supplier} onSaved={() => setAdding(false)} />}
      {!rows.length && !adding && <div className="card small muted">{c.section.empty}</div>}
      {rows.map((r) => {
        const st = statusOf(r);
        return (
          <details className="card" key={r.id}>
            <summary className="row" style={{ gap: 8, cursor: "pointer" }}>
              <b className="grow">{r.title}</b>
              {r.priceEur ? <span className="badge gray">€{r.priceEur} {c.model[r.priceModel as keyof typeof c.model] ?? ""}{r.deliveryDays ? ` · ${r.deliveryDays}d` : ""}</span> : null}
              {!supplier && r.public && <span className="badge ok">🤖 {c.pub.badge}</span>}
              <span className={`badge ${st === "draft" ? "gray" : st === "rejected" || st === "hidden" ? "warn" : "ok"}`}>{c.status[st as keyof typeof c.status] ?? st}</span>
            </summary>
            {r.item?.note && st !== "live" && <div className="callout small">{c.section.note}: {r.item.note}</div>}
            <Editor lang={lang} side={side} supplier={supplier} row={r} />
            {r.status === "draft" && (
              <div className="row" style={{ gap: 6, marginTop: 8 }}>
                <button className="btn sm" disabled={pending || r.missing.some((m) => m !== "forWhom")} onClick={() => start(async () => { await a.confirmPackage(r.id); })}>{c.card.confirm}</button>
                {r.missing.length > 0 && <span className="small muted">{c.card.missing.replace("{x}", r.missing.map((m) => c.field[m]).join(", "))}</span>}
              </div>
            )}
            {!supplier && side === "portal" && r.status === "confirmed" && (
              <div className="row" style={{ gap: 6, marginTop: 8, alignItems: "center" }}>
                <button className="btn sm ghost" disabled={pending} onClick={() => start(async () => { await portalActions.setPackagePublic(r.id, !r.public); })}>{r.public ? c.pub.off : c.pub.on}</button>
                <span className="small muted">{c.pub.hint}</span>
              </div>
            )}
            <button className="linklike small" disabled={pending} onClick={() => start(async () => { await a.removePackage(r.id); })}>{c.card.remove}</button>
          </details>
        );
      })}
    </section>
  );
}

function Editor({ lang, side, supplier, row, onSaved }: { lang: string; side: Side; supplier: boolean; row?: Row; onSaved?: () => void }) {
  const c = offeringsCopy(lang);
  const a = side === "portal" ? portalActions : partnerActions;
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<boolean | null>(null);
  return (
    <form className="stack" style={{ gap: 6, marginTop: 8 }} action={(f) => start(async () => { const ok = await a.savePackage(row?.id ?? null, f); setSaved(ok); if (ok) onSaved?.(); })}>
      <label className="small">{c.field.title}<input name="title" defaultValue={row?.title ?? ""} required minLength={2} maxLength={200} /></label>
      <label className="small">{c.field.includes}<textarea name="includes" rows={3} defaultValue={row?.includes.join("\n") ?? ""} /></label>
      <label className="small">{c.field.outcome}<input name="outcome" defaultValue={row?.outcome ?? ""} maxLength={400} /></label>
      <label className="small">{c.field.forWhom}<input name="forWhom" defaultValue={row?.forWhom === "–" ? "" : (row?.forWhom ?? "")} maxLength={300} /></label>
      <div className="row" style={{ gap: 8 }}>
        <label className="small">{c.field.model}
          <select name="priceModel" defaultValue={row?.priceModel ?? "fixed"}>{(["fixed", "monthly", "hourly", "quote"] as const).map((m) => <option key={m} value={m}>{c.model[m]}</option>)}</select>
        </label>
        <label className="small">{c.field.price}<input name="priceEur" inputMode="numeric" defaultValue={row?.priceEur ?? ""} style={{ width: 110 }} /></label>
        <label className="small">{c.field.days}<input name="deliveryDays" inputMode="numeric" defaultValue={row?.deliveryDays ?? ""} required={supplier} style={{ width: 90 }} /></label>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn sm ghost" disabled={pending}>{c.card.save}</button>
        {saved === false && <span className="small bad">✗</span>}
        {saved && <span className="small ok">✓</span>}
      </div>
    </form>
  );
}
