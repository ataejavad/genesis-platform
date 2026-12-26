"use client";

import { useState, useTransition } from "react";
import { buyersCopy } from "@/config/buyers-copy";
import { DROP_REASONS, OUTCOMES } from "@/config/buyer-finder";
import { firstContactRules } from "@/server/outreach-rules";
import type { buyersPage } from "@/server/buyer-finder";
import { buyerRoomLinkFor, findBuyersNow, recordBuyerLead, reviewBuyerLead, saveBuyerProfile, setBuyerAutoSend, suggestBuyerProfile } from "./actions";

type Page = Awaited<ReturnType<typeof buyersPage>>;
type Lead = Page["toReview"][number];
type Side = "customer" | "partner";
const fill = (s: string, v: Record<string, string | number | undefined>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const typesText = (t: Page["profile"]["buyerTypes"]) => t.map((b) => (b.terms.length === 1 && b.terms[0] === b.label ? b.label : `${b.label}: ${b.terms.join(", ")}`)).join("\n");

/** The company's Buyers page: who buys from it, then likely buyers by what needs doing (review → our check → send → outcome). */
export function BuyersPanel({ page, side, lang }: { page: Page; side: Side; lang: string }) {
  const t = buyersCopy(lang);
  const p = page.profile;
  const [editing, setEditing] = useState(p.status !== "confirmed");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (f: () => Promise<{ ok?: boolean; error?: string; added?: number }>, ok?: (r: { added?: number }) => string) =>
    start(async () => {
      const r = await f();
      setMsg(r.error ? t.errors[r.error] ?? t.errors.failed : ok ? ok(r) : null);
      if (!r.error) setEditing(false);
    });

  return (
    <div className="stack buyers-page">
      {msg && <div className="callout small" role="status">{msg}</div>}

      <section className="card stack" style={{ gap: 8 }}>
        <div className="row-between">
          <h3 style={{ margin: 0 }}>{t.profileTitle}</h3>
          {!editing && <button className="btn sm" onClick={() => setEditing(true)}>{t.edit}</button>}
        </div>
        <p className="muted small" style={{ margin: 0 }}>{p.status === "confirmed" ? t.profileConfirmed : t.profileDraft}</p>
        {editing ? (
          <form className="stack small" style={{ gap: 6 }} onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            fd.set("confirm", (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "confirm" ? "1" : "0");
            run(() => saveBuyerProfile(side, fd));
          }}>
            <label className="field">{t.sells}<textarea name="sells" rows={3} defaultValue={p.sells.join("\n")} /></label>
            <label className="field">{t.buyerTypes}<textarea name="buyerTypes" rows={4} defaultValue={typesText(p.buyerTypes)} /><span className="muted">{t.buyerTypesHelp}</span></label>
            <div className="grid g2">
              <label className="field">{t.countries}<input name="countries" defaultValue={p.countries.join(", ")} /></label>
              <label className="field">{t.regions}<input name="regions" defaultValue={p.regions.join(", ")} /></label>
            </div>
            <label className="field">{t.titles}<input name="titles" defaultValue={p.titles.join(", ")} /></label>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <button className="btn primary sm" name="action" value="confirm" disabled={pending}>{t.confirm}</button>
              <button className="btn sm" name="action" value="save" disabled={pending}>{t.save}</button>
              <button type="button" className="btn sm ghost" disabled={pending} onClick={() => run(() => suggestBuyerProfile(side))} title={t.suggestHelp}>✨ {t.suggest}</button>
            </div>
          </form>
        ) : (
          <div className="small stack" style={{ gap: 4 }}>
            <div><b>{p.sells[0]}</b>{p.sells.length > 1 && <span className="muted"> · {p.sells.slice(1).join(" · ")}</span>}</div>
            <div>{p.buyerTypes.map((b) => <span key={b.label} className="badge gray" style={{ marginInlineEnd: 4 }}>{b.label}</span>)}</div>
            <div className="muted">{[p.countries.join(", "), p.regions.join(", ")].filter(Boolean).join(" · ")}</div>
          </div>
        )}
      </section>

      {p.status === "confirmed" && (
        <section className="row" style={{ gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          {p.enabled ? (
            <>
              <button className="btn primary" disabled={pending || page.runsLeft === 0} onClick={() => run(() => findBuyersNow(side), (r) => (r.added ? fill(t.foundMsg, { n: r.added }) : t.noneFound))}>🔎 {pending ? t.finding : t.find}</button>
              <span className="muted small">{fill(t.runsLeft, { n: page.runsLeft })}</span>
            </>
          ) : (
            <div className="callout small">⏳ {t.notEnabled}</div>
          )}
        </section>
      )}

      {p.status === "confirmed" && <AutoSend page={page} side={side} t={t} pending={pending} run={run} />}

      <Group title={t.toReview} help={t.toReviewHelp} leads={page.toReview} t={t} render={(l) => <Review l={l} side={side} t={t} pending={pending} run={run} />} />
      <Group title={t.waiting} help={t.waitingHelp} leads={page.waiting} t={t} />
      <Group title={t.toSend} help={t.toSendHelp} leads={page.toSend} t={t} render={(l) => <><Send l={l} side={side} t={t} pending={pending} run={run} auto={p.autoSend && page.autoSendAll} />{side === "customer" && <RoomLink l={l} link={page.links[l.id]} t={t} onError={(e) => setMsg(t.errors[e] ?? t.errors.failed)} />}</>} />
      <Group title={t.open} leads={page.open} t={t} render={(l) => <>{side === "customer" && <RoomLink l={l} link={page.links[l.id]} t={t} onError={(e) => setMsg(t.errors[e] ?? t.errors.failed)} />}<Outcome l={l} side={side} t={t} pending={pending} run={run} /></>} />
      {page.done.length > 0 && <Group title={t.done} leads={page.done} t={t} />}
    </div>
  );
}

type T = ReturnType<typeof buyersCopy>;
type Run = (f: () => Promise<{ ok?: boolean; error?: string }>) => void;

function Group({ title, help, leads, t, render }: { title: string; help?: string; leads: Lead[]; t: T; render?: (l: Lead) => React.ReactNode }) {
  return (
    <section className="stack" style={{ gap: 8 }}>
      <h3 style={{ marginBottom: 0 }}>{title} <span className="muted small">({leads.length})</span></h3>
      {help && <p className="muted small" style={{ margin: 0 }}>{help}</p>}
      {!leads.length && <div className="card muted small">{t.empty}</div>}
      {leads.map((l) => (
        <article key={l.id} className="card stack" style={{ gap: 6 }}>
          <div className="row-between">
            <b>{l.website ? <a href={l.website.startsWith("http") ? l.website : `https://${l.website}`} target="_blank" rel="noreferrer">{l.name}</a> : l.name}</b>
            <span className="row" style={{ gap: 6 }}>
              <span className="badge gray">{t.status[l.status] ?? l.status}</span>
              <span className={`badge ${l.score >= 70 ? "ok" : l.score >= 50 ? "info" : "gray"}`}>{fill(t.score, { n: l.score })}</span>
            </span>
          </div>
          <div className="muted small">{[l.category, l.city ?? l.region, l.country].filter(Boolean).join(" · ")}</div>
          <ul className="small" style={{ margin: 0 }}>
            {l.reasons.map((r, i) => (
              <li key={i}>{t.reasons[r.code] ? fill(t.reasons[r.code], { ...r.v }) : r.text}{r.source && <> · <a href={r.source} target="_blank" rel="noreferrer" className="muted">{t.source}</a></>}</li>
            ))}
          </ul>
          {l.sentBy === "system" && <div className="small">✉️ {fill(t.auto.sent, { via: t.auto.via[l.sentVia ?? "email"] ?? l.sentVia ?? "" })}</div>}
          {l.note && <div className="small">💬 {t.ourNote}: {l.note}</div>}
          {render?.(l)}
        </article>
      ))}
    </section>
  );
}

function Message({ l, t }: { l: Lead; t: T }) {
  const [copied, setCopied] = useState(false);
  return (
    <details className="small" open={l.status === "approved"}>
      <summary>{t.message}</summary>
      <p style={{ whiteSpace: "pre-wrap", margin: "6px 0" }} dir="auto">{l.message.local}</p>
      {l.status === "approved" && (
        <button type="button" className="btn sm" onClick={() => navigator.clipboard?.writeText(l.message.local).then(() => setCopied(true))}>📋 {copied ? t.copied : t.copy}</button>
      )}
    </details>
  );
}

function Review({ l, side, t, pending, run }: { l: Lead; side: Side; t: T; pending: boolean; run: Run }) {
  const [reason, setReason] = useState<string>("wrong_type");
  return (
    <>
      <Message l={l} t={t} />
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button className="btn primary sm" disabled={pending} onClick={() => run(() => reviewBuyerLead(side, l.id, "keep"))}>✓ {t.keep}</button>
        <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t.drop} style={{ width: "auto" }}>
          {DROP_REASONS.map((r) => <option key={r} value={r}>{t.dropReasons[r]}</option>)}
        </select>
        <button className="btn sm" disabled={pending} onClick={() => run(() => reviewBuyerLead(side, l.id, "drop", reason))}>✕ {t.drop}</button>
      </div>
    </>
  );
}

function Send({ l, side, t, pending, run, auto }: { l: Lead; side: Side; t: T; pending: boolean; run: Run; auto: boolean }) {
  return (
    <>
      <Message l={l} t={t} />
      {auto && <div className={`callout small ${l.sendBlocked ? "" : "ok"}`}>{l.sendBlocked ? `⏸ ${t.auto.blocked}` : `⏳ ${t.auto.will}`}</div>}
      <div className="row small" style={{ gap: 12, flexWrap: "wrap" }}>
        {l.contact.linkedinSearch && <a href={l.contact.linkedinSearch} target="_blank" rel="noreferrer">🔗 {t.linkedin}{l.contact.role ? ` (${l.contact.role})` : ""}</a>}
        {l.contact.phone && <span>📞 {t.call}: {l.contact.phone}</span>}
      </div>
      <p className="muted small" style={{ margin: 0 }}>{firstContactRules(l.country, l.contact.phone).map((c) => t.rules[c]).join(" ")}</p>
      <div><button className="btn primary sm" disabled={pending} onClick={() => run(() => recordBuyerLead(side, l.id, "contacted"))}>✓ {t.outcomes.contacted}</button></div>
    </>
  );
}

/** The company's choice: we send approved first contacts for it (Javad's overall switch must also be on). */
function AutoSend({ page, side, t, pending, run }: { page: Page; side: Side; t: T; pending: boolean; run: Run }) {
  const p = page.profile;
  const [replyTo, setReplyTo] = useState(p.replyTo ?? "");
  return (
    <section className="card stack" style={{ gap: 8 }}>
      <div className="row-between">
        <h3 style={{ margin: 0 }}>{t.auto.title}</h3>
        <span className={`badge ${p.autoSend ? "ok" : "gray"}`}>{p.autoSend ? t.auto.on : t.auto.off}</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>{t.auto.help}</p>
      <div className="row small" style={{ gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label className="field grow">{t.auto.replyTo}<input type="email" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} placeholder="sales@…" /></label>
        <button className={`btn sm ${p.autoSend ? "" : "primary"}`} disabled={pending} onClick={() => run(() => setBuyerAutoSend(side, !p.autoSend, replyTo))}>{p.autoSend ? t.auto.switchOff : t.auto.switchOn}</button>
      </div>
      {p.autoSend && !page.autoSendAll && <p className="muted small" style={{ margin: 0 }}>{t.auto.globalOff}</p>}
      <p className="muted small" style={{ margin: 0 }}>🔎 {t.auto.sources}</p>
    </section>
  );
}

function Outcome({ l, side, t, pending, run }: { l: Lead; side: Side; t: T; pending: boolean; run: Run }) {
  // stages only move forward; "not interested" closes it at any point
  const at = OUTCOMES.indexOf(l.status as (typeof OUTCOMES)[number]);
  const next = OUTCOMES.filter((o, i) => o === "lost" || (o !== "contacted" && i > at));
  return (
    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
      {next.map((o) => <button key={o} className={`btn sm ${o === "won" ? "primary" : ""}`} disabled={pending} onClick={() => run(() => recordBuyerLead(side, l.id, o))}>{t.outcomes[o]}</button>)}
    </div>
  );
}

/** Guest entry for buyers: a private room link the company adds to its own message; the buyer talks there without an account. */
function RoomLink({ l, link, t, onError }: { l: Lead; link?: { link: string | null; status: string; roomId: string }; t: T; onError: (e: string) => void }) {
  const [made, setMade] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const url = made ?? link?.link ?? null;
  if (link?.status === "joined") return <div className="callout small ok">✅ {t.room.joined} · <a href={`/portal/rooms/${link.roomId}`}>{t.room.open}</a></div>;
  if (link?.status === "declined") return <p className="muted small" style={{ margin: 0 }}>{t.room.declined}</p>;
  return (
    <div className="stack small" style={{ gap: 6 }}>
      {url ? (
        <>
          <span className="muted">{t.room.lead}</span>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <input readOnly value={url} dir="ltr" style={{ flex: 1, minWidth: 220 }} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn sm" onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true))}>🔗 {copied ? t.room.copied : t.room.copy}</button>
            {link?.roomId && <a className="btn sm ghost" href={`/portal/rooms/${link.roomId}`}>{t.room.open}</a>}
          </div>
        </>
      ) : (
        <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {link?.status === "expired" && <span className="muted">{t.room.expired}</span>}
          <button type="button" className="btn sm" disabled={pending} onClick={() => start(async () => { const r = await buyerRoomLinkFor("customer", l.id); if ("error" in r) onError(r.error as string); else setMade(r.link ?? null); })}>🚪 {t.room.make}</button>
        </div>
      )}
    </div>
  );
}
