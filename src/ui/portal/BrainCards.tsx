"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { brainCopy } from "@/config/brain-copy";
import { offeringsCopy } from "@/config/offerings-copy";
import type { BrainCard } from "@/server/brain";
import * as partnerActions from "../partner/actions";
import * as portalActions from "./actions";

/*
 * Persona cards in the chat (2026-12-15): one-tap answers for "Build your Persona", facts just added (with Undo),
 * new facts to keep or drop, and the Persona meter. Same cards for customers and partners; `side` picks the actions.
 */
type Side = "portal" | "partner";
type Props = { card: BrainCard; lang: string; side: Side; onSend?: (text: string) => void; onDone?: (text: string) => void };

export function BrainCardView({ card, lang, side, onSend, onDone }: Props) {
  switch (card.type) {
    case "choices":
      return (
        <div className="wchoices" role="group">
          {card.options.map((o) => <button key={o} className="chip" onClick={() => onSend?.(o)}>{o}</button>)}
        </div>
      );
    case "learned":
      return <Learned data={card.data} lang={lang} side={side} onDone={onDone} />;
    case "fresh":
      return <Fresh data={card.data} lang={lang} side={side} />;
    case "persona":
      return <Meter data={card.data} lang={lang} />;
    case "offerings":
      return <PackagesCard card={card} lang={lang} side={side} />;
  }
}

function Learned({ data, lang, side, onDone }: { data: { id: string; title: string }[]; lang: string; side: Side; onDone?: (t: string) => void }) {
  const c = brainCopy(lang);
  const [gone, setGone] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const undo = side === "portal" ? portalActions.undoFact : partnerActions.undoFact;
  const left = data.filter((f) => !gone.includes(f.id));
  if (!left.length) return null;
  return (
    <div className="wlearned" aria-label={c.learned.title}>
      {left.map((f) => (
        <span key={f.id} className="pchip">
          <span aria-hidden>✓</span> {f.title}
          <button className="linklike" disabled={pending} onClick={() => start(async () => { if (await undo(f.id)) { setGone((g) => [...g, f.id]); onDone?.(c.learned.undone); } })}>{c.learned.undo}</button>
        </span>
      ))}
    </div>
  );
}

function Fresh({ data, lang, side }: { data: { id: string; title: string }[]; lang: string; side: Side }) {
  const c = brainCopy(lang);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();
  const decide = side === "portal" ? portalActions.decideFresh : partnerActions.decideFresh;
  const act = (id: string, keep: boolean) => start(async () => { if (await decide(id, keep)) setDone((d) => ({ ...d, [id]: keep })); });
  return (
    <div className="card wcard">
      <div className="wcard-head"><b>🧠 {c.fresh.title}</b></div>
      <p className="small muted" style={{ margin: "0 0 6px" }}>{c.fresh.sub}</p>
      <ul className="wlist">
        {data.map((f) => (
          <li key={f.id}>
            <span className="grow">{f.title}</span>
            {f.id in done ? <span className="badge ok">{done[f.id] ? c.fresh.kept : "–"}</span> : (
              <>
                <button className="btn sm" disabled={pending} onClick={() => act(f.id, true)}>{c.fresh.keep}</button>
                <button className="btn sm ghost" disabled={pending} onClick={() => act(f.id, false)}>{c.fresh.drop}</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Meter({ data, lang }: { data: Extract<BrainCard, { type: "persona" }>["data"]; lang: string }) {
  const c = brainCopy(lang);
  return (
    <div className="card wcard">
      <div className="wcard-head"><b>{c.panel.title}</b><span className="spacer" /><span className="num">{data.completeness}%</span></div>
      <div className="wmeter" aria-hidden><span style={{ width: `${data.completeness}%` }} /></div>
      <ul className="wchapters">
        {data.chapters.map((ch) => <li key={ch.id}><span>{ch.icon} {ch.name}</span><em>{ch.n ? (ch.from ?? "") : "—"}</em></li>)}
      </ul>
      <Link className="btn sm" href={data.href}>{c.build.open} →</Link>
    </div>
  );
}

/** Package cards made with the Persona (2026-12-17): each one confirmed or removed by the company itself. */
function PackagesCard({ card, lang, side }: { card: Extract<BrainCard, { type: "offerings" }>; lang: string; side: Side }) {
  const c = offeringsCopy(lang);
  const [state, setState] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const confirm = side === "portal" ? portalActions.confirmPackage : partnerActions.confirmPackage;
  const remove = side === "portal" ? portalActions.removePackage : partnerActions.removePackage;
  const field = (f: string) => c.field[f === "price" ? "price" : (f as keyof typeof c.field)];
  const href = side === "portal" ? "/portal/company?tab=face#packages" : "/partner/persona?tab=face#packages";
  return (
    <div className="card wcard">
      <div className="wcard-head"><b>📦 {c.card.title}</b></div>
      <ul className="wlist">
        {card.data.filter((o) => state[o.id] !== "removed").map((o) => {
          const status = state[o.id] ?? o.status;
          return (
            <li key={o.id} style={{ display: "block", padding: "8px 0" }}>
              <div className="row" style={{ gap: 8 }}>
                <b className="grow">{o.title}</b>
                {o.price && <span className="badge gray">{o.price}</span>}
                <span className={`badge ${status === "draft" ? "gray" : "ok"}`}>{c.status[status as keyof typeof c.status] ?? status}</span>
              </div>
              {o.includes.length > 0 && <div className="small muted" style={{ marginTop: 4 }}>{o.includes.join(" · ")}</div>}
              {o.outcome && <div className="small">→ {o.outcome}</div>}
              {o.missing.length > 0 && <div className="small muted">{c.card.missing.replace("{x}", o.missing.map(field).join(", "))}</div>}
              {status === "draft" && (
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn sm" disabled={pending || o.missing.length > 0} onClick={() => start(async () => { if (await confirm(o.id)) setState((s) => ({ ...s, [o.id]: side === "partner" ? "review" : "confirmed" })); })}>{c.card.confirm}</button>
                  <button className="btn sm ghost" disabled={pending} onClick={() => start(async () => { if (await remove(o.id)) setState((s) => ({ ...s, [o.id]: "removed" })); })}>{c.card.remove}</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Link className="btn sm ghost" href={href}>{c.card.edit} →</Link>
    </div>
  );
}
