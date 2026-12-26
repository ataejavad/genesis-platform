"use client";

import { type ReactNode, useState, useTransition } from "react";
import { moneyCopy } from "@/config/money-copy";
import { payCopy } from "@/config/pay-copy";
import { NUM_LOCALE } from "@/config/portal-copy";
import { workspaceCopy } from "@/config/workspace-copy";
import type { ProfileCardData, ServiceDraft } from "@/server/partner-chat";
import type { ContractCardData, InvoiceCardData } from "@/server/portal-chat";
import type { WorkspaceFile } from "@/server/workspace";

/*
 * Cards of the chat workspace (2026-12-15), shared by the customer dashboard and the partner portal: files both
 * ways, contracts to sign, payments with bank details. Nothing here moves money or signs: buttons open the signing
 * flow, copy the bank details or ask the person to confirm.
 */

type P = { lang: string };
const money = (n: number, lang: string) => new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const day = (iso: string, lang: string) => new Intl.DateTimeFormat(NUM_LOCALE[lang] ?? "en-GB", { dateStyle: "medium" }).format(new Date(iso));
const kb = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const ext = (name: string) => (name.split(".").pop() ?? "").slice(0, 4).toUpperCase();

/** Light formatting for the assistant's words: **bold**, "- " lists, line breaks. No HTML from the model. */
export function Rich({ text }: { text: string }) {
  const inline = (s: string, k: number): ReactNode[] => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <b key={`${k}-${i}`}>{part.slice(2, -2)}</b> : part));
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`l${blocks.length}`}>{list.map((li, i) => <li key={i}>{inline(li, i)}</li>)}</ul>);
    list = [];
  };
  text.split("\n").forEach((line, i) => {
    const m = line.match(/^\s*[-•*]\s+(.*)$/);
    if (m) return void list.push(m[1]);
    flush();
    if (line.trim()) blocks.push(<p key={`p${i}`}>{inline(line, i)}</p>);
  });
  flush();
  return <>{blocks}</>;
}

export function FilesCard({ data, lang }: P & { data: WorkspaceFile[] }) {
  const w = workspaceCopy(lang).files;
  if (!data.length) return <div className="card pcard muted small">{w.none}</div>;
  return (
    <div className="card pcard wcard">
      <div className="wcard-h">📁 {w.title}</div>
      <ul className="wfiles">
        {data.map((f) => (
          <li key={f.id}>
            <span className="wfile-ico" aria-hidden>{ext(f.name) || "FILE"}</span>
            <span className="grow">
              <a href={f.href} target="_blank" rel="noopener">{f.name}</a>
              <span className="muted small"> · {f.direction === "in" ? w.in : w.out} · {day(f.at, lang)} · {kb(f.size)}</span>
              {f.note && <span className="muted small wfile-note">{f.note}</span>}
            </span>
            <a className="btn sm" href={f.href} target="_blank" rel="noopener">{w.open}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ContractsCard({ data, lang }: P & { data: ContractCardData[] }) {
  const w = workspaceCopy(lang).contracts;
  return (
    <div className="card pcard wcard">
      {data.map((c) => (
        <div key={c.id} className="wrow">
          <span className="wdoc" aria-hidden>📝</span>
          <span className="grow">
            <b>{c.title}</b>
            <span className={`small ${c.status === "sent" ? "warn-text" : "muted"}`}>{c.status === "signed" && c.signedAt ? `✓ ${w.signed.replace("{d}", day(c.signedAt, lang))}` : w.toSign}</span>
          </span>
          <a className={`btn sm ${c.status === "sent" ? "primary" : ""}`} href={c.href}>{c.status === "sent" ? w.sign : w.open}</a>
        </div>
      ))}
    </div>
  );
}

function Copy({ value, lang }: { value: string; lang: string }) {
  const w = workspaceCopy(lang).invoices;
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn xs" onClick={() => navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>
      {done ? w.copied : w.copy}
    </button>
  );
}

export function InvoicesCard({ data, lang }: P & { data: InvoiceCardData[] }) {
  const w = workspaceCopy(lang).invoices;
  const m = moneyCopy(lang).billing;
  const [openId, setOpenId] = useState<string | null>(data.find((i) => i.status === "requested")?.id ?? null);
  return (
    <div className="card pcard wcard">
      {data.map((i) => {
        const open = i.status === "requested";
        return (
          <div key={i.id} className="winv">
            <div className="wrow">
              <span className="wdoc" aria-hidden>🧾</span>
              <span className="grow">
                <b>{m.kinds[i.kind] ?? i.kind}: {i.title}</b>
                <span className="small muted">{open ? `${m.due}: ${day(i.dueAt, lang)}` : `✓ ${w.paid}${i.paidAt ? ` · ${day(i.paidAt, lang)}` : ""}${i.number ? ` · ${i.number}` : ""}`}</span>
              </span>
              <b className="num">{money(i.totalEur, lang)}</b>
              {open && <button type="button" className="btn sm primary" aria-expanded={openId === i.id} onClick={() => setOpenId(openId === i.id ? null : i.id)}>{w.pay}</button>}
            </div>
            {open && openId === i.id && i.payUrl && (
              <div className="wpay">
                <a className="btn primary" href={i.payUrl}>💳 {payCopy(lang).payNow}</a>
              </div>
            )}
            {open && openId === i.id && (
              <div className="wpay">
                <div className="stack small" style={{ gap: 6, flex: 1, minWidth: 220 }}>
                  {i.iban ? (
                    <>
                      <span>{m.holder}: <b>{i.holder}</b></span>
                      <span className="row" style={{ gap: 6 }}>IBAN: <b className="ltr">{i.iban.replace(/(.{4})/g, "$1 ").trim()}</b> <Copy value={i.iban} lang={lang} /></span>
                      {i.bic && <span>BIC: <span className="ltr">{i.bic}</span></span>}
                    </>
                  ) : <span className="muted">{m.noIban}</span>}
                  <span className="row" style={{ gap: 6 }}>{m.reference}: <b className="ltr">{i.reference}</b> <Copy value={i.reference} lang={lang} /></span>
                  <span>{m.amount}: <b className="num">{money(i.totalEur, lang)}</b></span>
                </div>
                {i.qr && <figure className="wqr"><div dangerouslySetInnerHTML={{ __html: i.qr }} /><figcaption className="muted">{m.scan}</figcaption></figure>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ProfileCard({ data, lang, onSend }: P & { data: ProfileCardData; onSend?: (text: string) => void }) {
  const w = workspaceCopy(lang).partner;
  const row = (label: string, ok: boolean, value: ReactNode) => (
    <li><span className={ok ? "wok" : "wmiss"} aria-hidden>{ok ? "✓" : "○"}</span><span className="grow">{label}</span><span className="small muted">{value}</span></li>
  );
  return (
    <div className="card pcard wcard">
      <div className="wcard-h">🤝 {w.profile.title}</div>
      <ul className="wprofile">
        {row(w.profile.contract, data.contract === "signed", data.contract === "signed" ? w.profile.ok : data.contractHref ? <a href={data.contractHref}>{workspaceCopy(lang).contracts.sign}</a> : "—")}
        {row(w.profile.iban, data.iban, data.iban ? w.profile.ok : "—")}
        {row(w.profile.skills, data.skills.length > 0, data.skills.join(", ") || "—")}
        {row(w.profile.services, data.services.length > 0, data.services.map((s) => `${s.title} (${money(s.priceEur, lang)} ${w.service.price[s.priceModel] ?? ""})`).join(" · ") || "—")}
        {row(w.profile.docs, data.docs.some((d) => d.status !== "rejected"), data.docs.length || "—")}
        {row(w.profile.capacity, true, data.capacity)}
      </ul>
      {data.missing.length ? (
        <div className="wmissing">
          <span className="small"><b>{w.profile.missing}:</b></span>
          {data.missing.map((k) =>
            k === "services" ? (
              <button key={k} type="button" className="chip" onClick={() => onSend?.(w.asks[k])}>{w.asks[k]}</button>
            ) : (
              // signing, bank details and documents have their own secure pages
              <a key={k} className="chip" href={k === "contract" ? (data.contractHref ?? "/partner/profile") : "/partner/profile"}>{w.asks[k]} →</a>
            ),
          )}
        </div>
      ) : <div className="small muted" style={{ marginTop: 8 }}>{w.profile.none}</div>}
    </div>
  );
}

export function ServiceCard({ data, lang, onAdd, onDone }: P & { data: ServiceDraft; onAdd: (d: ServiceDraft) => Promise<{ ok: boolean; text: string }>; onDone?: (text: string) => void }) {
  const w = workspaceCopy(lang).partner.service;
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="card pcard wcard">
      <div className="wcard-h">🧰 {w.title}</div>
      <div className="wrow">
        <span className="grow"><b>{data.title}</b><span className="small muted">{money(data.priceEur, lang)} {w.price[data.priceModel]} · {w.days.replace("{n}", String(data.deliveryDays))}</span></span>
        <button type="button" className="btn sm primary" disabled={pending || done} onClick={() => start(async () => { const r = await onAdd(data); if (r.ok) setDone(true); onDone?.(r.text); })}>{done ? "✓" : w.add}</button>
      </div>
    </div>
  );
}

/** Offer to teach the company's Persona from a file just sent; the reader only suggests, the customer keeps. */
export function TeachCard({ data, lang, onTeach, onDone }: P & { data: { fileId: string; name: string }; onTeach: (id: string) => Promise<{ ok: boolean; text: string; link?: string | null }>; onDone?: (text: string) => void }) {
  const w = workspaceCopy(lang).teach;
  const [state, setState] = useState<{ text: string; link?: string | null } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card pcard wcard wteach">
      <div className="wrow">
        <img src="/brand/symbol.svg" alt="" width={22} height={22} />
        <span className="grow"><b>{w.title}</b><span className="small muted">{w.sub}</span></span>
        {!state && <button type="button" className="btn sm primary" disabled={pending} onClick={() => start(async () => { const r = await onTeach(data.fileId); setState(r); if (!r.link) onDone?.(r.text); })}>{pending ? "…" : w.go}</button>}
      </div>
      {state?.link && <div className="row small" style={{ gap: 8, marginTop: 8 }}><span>{state.text}</span><a className="btn sm" href={state.link}>{w.open} →</a></div>}
    </div>
  );
}
