"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { fmtEur } from "@/config/portal-copy";
import { roomCopy } from "@/config/room-copy";
import type { RoomView as View } from "@/server/rooms";
import { chooseInRoom, loadRoom, offerInRoom, sendInRoom } from "./actions";

type Side = "customer" | "partner" | "us";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

/** The words for a member, from the reader's side (labels come from rooms.ts as neutral keys). */
function label(raw: string, t: ReturnType<typeof roomCopy>, name?: string | null) {
  if (raw === "you") return name ? `${name} (${t.you.toLowerCase()})` : t.you;
  if (raw === "team") return t.team;
  if (raw === "Legend Partner") return t.us;
  if (raw.startsWith("supplier:")) return fill(t.supplier, { x: raw.slice(9) });
  if (raw.startsWith("C-")) return fill(t.client, { code: raw });
  return raw;
}

export function RoomView({ initial, side, lang, base }: { initial: View; side: Side; lang: string; base: string }) {
  const t = roomCopy(lang);
  const [v, setV] = useState(initial);
  const [text, setText] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const tokens = (s: string) => s.replaceAll("⟦contact⟧", t.contact).replaceAll("⟦name⟧", t.name);
  const date = (s: string) => new Date(s).toLocaleString(lang === "fa" ? "fa-IR" : lang, { dateStyle: "medium", timeStyle: "short" });

  // a room is live: new messages arrive without a reload
  useEffect(() => {
    const id = setInterval(() => loadRoom(side, v.room.id).then(setV).catch(() => {}), 12000);
    return () => clearInterval(id);
  }, [side, v.room.id]);
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [v.messages.length]);

  const send = () => {
    if (!text.trim()) return;
    setErr(null);
    start(async () => {
      const r = await sendInRoom(side, v.room.id, text, to || null);
      if ("error" in r) setErr(t.failed);
      else { setV(r.view!); setText(""); }
    });
  };
  const open = v.room.status === "open";
  const event = (d: Record<string, unknown>) => {
    const e = String(d.event ?? "");
    const vars: Record<string, string | number> = {
      need: String(d.need ?? ""), letter: String(d.letter ?? ""), title: String(d.title ?? ""), days: Number(d.days ?? 0),
      price: d.priceEur != null ? fmtEur(Number(d.priceEur), lang) : "", basis: t.basis[String(d.basis ?? "")] ?? "", note: d.note ? ` ${String(d.note)}` : "",
    };
    return fill(t.events[e] ?? e, vars);
  };

  return (
    <div className="room">
      <div className="room-head">
        <a className="muted small" href={base}>← {t.back}</a>
        <h1>{v.room.title}</h1>
        <div className="room-tags">
          <span className="badge">{t.kinds[v.room.kind]}</span>
          {v.mission?.status && <span className="badge info">{t.mstatus[v.mission.status]}</span>}
          {v.mission?.maxPriceEur != null && <span className="badge">{fill(t.budget, { eur: fmtEur(v.mission.maxPriceEur, lang) })}</span>}
          {v.mission?.byDate && <span className="badge">{fill(t.byDate, { date: new Date(v.mission.byDate).toLocaleDateString(lang === "fa" ? "fa-IR" : lang) })}</span>}
        </div>
      </div>

      <div className="room-grid">
        <section className="room-main">
          <div className="room-pin"><b>⏱</b> {fill(t.waiting[v.waiting.key] ?? "", { n: v.waiting.n ?? 0 })}</div>

          {side !== "partner" && v.room.kind === "request" && (
            <div className="card room-compare">
              <div className="row-between"><h3>⚖️ {t.compareTitle}</h3></div>
              <p className="muted small">{t.compareNote}</p>
              {v.offers.length === 0 ? <p className="muted">{t.noOffers}</p> : (
                <div className="offer-grid">
                  {v.offers.map((o) => (
                    <div key={o.id} className={`offer${o.status === "chosen" ? " chosen" : ""}${o.status === "declined" ? " declined" : ""}`}>
                      <div className="offer-who">{label(o.label, t)}</div>
                      <div className="offer-price">{fmtEur(o.priceEur, lang)}</div>
                      <div className="offer-meta"><span className={`badge ${o.basis === "firm" ? "ok" : "warn"}`}>{t.basis[o.basis]}</span> <span className="badge">{fill(t.days, { n: o.days })}</span>{o.overBudget && <span className="badge bad">{t.overBudget}</span>}</div>
                      <p className="small">{tokens(o.scope)}</p>
                      {side === "customer" && o.status === "open" && open ? (
                        <button className="btn ok" disabled={pending} onClick={() => start(async () => { const r = await chooseInRoom(o.id); if ("roomId" in r) location.href = `${base}/${r.roomId}`; else setErr(t.failed); })}>{t.choose}</button>
                      ) : <span className="muted small">{t.ostatus[o.status]}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {side === "partner" && v.room.kind === "request" && (
            <OfferBox v={v} lang={lang} onDone={setV} />
          )}

          <div className="room-msgs" aria-live="polite">
            {v.messages.map((m) =>
              m.side === "system" ? (
                <div key={m.id} className="room-sys">
                  <span>{event(m.data ?? {})}</span>
                  {typeof m.data?.to === "string" && <a href={`${base}/${m.data.to}`}> {t.goTo} →</a>}
                  <time>{date(m.at)}</time>
                </div>
              ) : (
                <div key={m.id} className={`room-msg ${m.own ? "own" : ""} side-${m.side}`}>
                  <div className="room-by">
                    <b>{label(m.who.label, t, m.authorName)}</b>
                    {m.ai && <span className="badge ai" title="AI">{t.ai}</span>}
                    {m.to && <span className="muted small"> → {label(m.to, t)}</span>}
                    <time>{date(m.at)}</time>
                  </div>
                  {m.data?.offer ? (
                    <div className="room-offer-line">💶 {fmtEur(Number((m.data.offer as { priceEur: number }).priceEur), lang)} · {t.basis[String((m.data.offer as { basis: string }).basis)]} · {fill(t.days, { n: Number((m.data.offer as { days: number }).days) })}</div>
                  ) : null}
                  <div className="room-text">{tokens(m.text)}</div>
                  {m.shownOther && <div className="room-shown small">→ {tokens(m.shownOther)}</div>}
                  {m.status === "held" && <div className="room-held small">⏳ {fill(t.held, { reasons: m.risk.map((r) => t.risks[r] ?? r).join(", ") })}</div>}
                  {m.status === "rejected" && <div className="room-rej small">✋ {t.rejected}{m.note ? ` ${m.note}` : ""}</div>}
                </div>
              ),
            )}
            <div ref={end} />
          </div>

          {open ? (
            <div className="room-compose">
              {side !== "partner" && v.room.kind === "request" && v.suppliers.length > 0 && (
                <select className="small" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t.toAll}>
                  <option value="">{t.toAll}</option>
                  {v.suppliers.map((s) => <option key={s.id} value={s.id}>{fill(t.toOne, { x: label(s.label, t) })}</option>)}
                </select>
              )}
              <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t.placeholder} rows={2} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <button className="btn primary" disabled={pending || !text.trim()} onClick={send}>{t.send}</button>
            </div>
          ) : <p className="muted">{t.closed}</p>}
          {err && <p className="badge bad">{err}</p>}
        </section>

        <aside className="room-side">
          {v.mission && (
            <div className="card">
              <h4>{t.need}</h4>
              <p className="small">{tokens(v.mission.need)}</p>
            </div>
          )}
          <div className="card">
            <h4>{t.members}</h4>
            <ul className="room-members">
              {v.members.map((m) => (
                <li key={m.id}>
                  <span className={`dot side-${m.side}`} aria-hidden /> {label(m.label === "you" ? "you" : m.label, t)}
                  {(m.kind === "persona" || m.kind === "agent") && <span className="badge ai">{t.ai}</span>}
                  {m.status === "invited" && <span className="muted small"> · {t.invited}</span>}
                </li>
              ))}
            </ul>
          </div>
          <p className="muted small">🛡️ {t.filterNote}</p>
        </aside>
      </div>
    </div>
  );
}

function OfferBox({ v, lang, onDone }: { v: View; lang: string; onDone: (x: View) => void }) {
  const t = roomCopy(lang);
  const mine = v.offers[0];
  const [price, setPrice] = useState("");
  const [basis, setBasis] = useState<"firm" | "estimate">("firm");
  const [days, setDays] = useState("");
  const [scope, setScope] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const live = v.room.status === "open";
  return (
    <div className="card room-offerbox">
      <h3>💶 {t.offerTitle}</h3>
      {mine && <p className="small"><b>{fmtEur(mine.priceEur, lang)}</b> · {t.basis[mine.basis]} · {fill(t.days, { n: mine.days })} · <span className="badge">{t.ostatus[mine.status]}</span></p>}
      {live && (!mine || ["check", "open"].includes(mine.status)) && (
        <form className="offer-form" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await offerInRoom(v.room.id, { priceEur: Number(price), basis, days: Number(days), scope }); if ("error" in r) setMsg(t.failed); else { onDone(r.view!); setMsg(t.offerSent); setScope(""); } }); }}>
          <label>{t.priceLabel}<input type="number" min={1} required value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <label>{t.basisLabel}<select value={basis} onChange={(e) => setBasis(e.target.value as "firm" | "estimate")}><option value="firm">{t.basis.firm}</option><option value="estimate">{t.basis.estimate}</option></select></label>
          <label>{t.daysLabel}<input type="number" min={1} required value={days} onChange={(e) => setDays(e.target.value)} /></label>
          <label className="wide">{t.scopeLabel}<textarea required minLength={10} rows={2} value={scope} onChange={(e) => setScope(e.target.value)} /></label>
          <button className="btn primary" disabled={pending}>{t.sendOffer}</button>
        </form>
      )}
      {msg && <p className="small muted">{msg}</p>}
    </div>
  );
}
