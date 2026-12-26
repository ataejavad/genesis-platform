"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { fmtEur } from "@/config/portal-copy";
import { roomCopy } from "@/config/room-copy";
import { trustCopy } from "@/config/trust-copy";
import { ndaText } from "@/config/trust";
import type { ReaderView as View } from "@/server/rooms";
import { chooseInRoom, draftInRoom, fileInRoom, loadRoom, ndaInRoom, offerInRoom, orderInRoom, sendInRoom, translateFileIn } from "./actions";
import { GuestInviteBox } from "./GuestInviteBox";

type Side = "customer" | "partner" | "us";
/** "guest": an outside person without an account (guest entry); they see the room as a supplier does. */
type Act = Side | "guest";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

/** The words for a member, from the reader's side (labels come from rooms.ts as neutral keys). */
function label(raw: string, t: ReturnType<typeof roomCopy>, name?: string | null) {
  if (raw === "you") return name ? `${name} (${t.you.toLowerCase()})` : t.you;
  if (raw === "team") return t.team;
  if (raw === "buyer") return t.buyer;
  if (raw === "Legend Partner") return t.us;
  if (raw.startsWith("supplier:")) return fill(t.supplier, { x: raw.slice(9) });
  if (raw.startsWith("C-")) return fill(t.client, { code: raw });
  return raw;
}

type Badge = { level: string; score: number | null } | null;

/** Trust hub: the other side's level and score, never its name. */
export function TrustBadge({ b, lang }: { b: Badge; lang: string }) {
  if (!b) return null;
  const tc = trustCopy(lang);
  return (
    <span className="trust-badge" title={tc.trustTitle}>
      <span className={`badge ${b.level === "verified" ? "ok" : b.level === "basic" ? "info" : ""}`}>{b.level === "none" ? tc.noBadge : tc.badge[b.level]}</span>
      {b.score != null && <span className="badge gray">{tc.score} {fill(tc.scoreOf, { n: b.score })}</span>}
    </span>
  );
}

export function RoomView({ initial, side: act, lang, base, banner, ndaLocked }: { initial: View; side: Act; lang: string; base: string; banner?: React.ReactNode; ndaLocked?: string }) {
  const side: Side = act === "guest" ? "partner" : act;
  const guest = act === "guest";
  const t = roomCopy(lang);
  const tc = trustCopy(lang);
  const [secret, setSecret] = useState(false);
  const [v, setV] = useState(initial);
  const [text, setText] = useState("");
  const [to, setTo] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [drafted, setDrafted] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [orig, setOrig] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const langName = (l: string | null) => (l ? t.langNames[l] ?? l : "");
  const end = useRef<HTMLDivElement>(null);
  const tokens = (s: string) => s.replaceAll("⟦contact⟧", t.contact).replaceAll("⟦name⟧", t.name);
  const date = (s: string) => new Date(s).toLocaleString(lang === "fa" ? "fa-IR" : lang, { dateStyle: "medium", timeStyle: "short" });

  // a room is live: new messages arrive without a reload
  useEffect(() => {
    const id = setInterval(() => loadRoom(act, v.room.id, lang).then(setV).catch(() => {}), 12000);
    return () => clearInterval(id);
  }, [act, v.room.id, lang]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [v.messages.length]);

  const send = () => {
    if (!text.trim()) return;
    setErr(null);
    start(async () => {
      const r = await sendInRoom(act, v.room.id, text, to || null, lang, drafted);
      if ("error" in r) setErr(t.failed);
      else { setV(r.view!); setText(""); setDrafted(false); }
    });
  };
  const attach = (file: File) => {
    setErr(null);
    if (file.size > 8 * 1024 * 1024) return setErr(t.fileErr.too_large);
    const fd = new FormData();
    fd.set("file", file);
    if (to) fd.set("to", to);
    if (secret) fd.set("confidential", "1");
    start(async () => {
      const r = await fileInRoom(act, v.room.id, fd, lang);
      if ("error" in r) setErr(t.fileErr[r.error as string] ?? t.failed);
      else setV(r.view!);
      if (fileRef.current) fileRef.current.value = "";
    });
  };
  const draft = () => {
    setErr(null);
    setBusy("draft");
    start(async () => {
      const r = await draftInRoom(act, v.room.id, lang);
      setBusy(null);
      if ("error" in r) setErr(t.draftErr[r.error as string] ?? t.failed);
      else { setText(r.text); setDrafted(true); }
    });
  };
  const copyFile = (id: string) => {
    setErr(null);
    setBusy(id);
    start(async () => {
      const r = await translateFileIn(act, v.room.id, id, lang);
      setBusy(null);
      if ("error" in r) setErr(t.fileErr[r.error as string] ?? t.failed);
      else setV(r.view!);
    });
  };
  const open = v.room.status === "open";
  const event = (d: Record<string, unknown>) => {
    const e = String(d.event ?? "");
    const vars: Record<string, string | number> = {
      need: String(d.need ?? ""), letter: String(d.letter ?? ""), title: String(d.title ?? ""), days: Number(d.days ?? 0),
      price: d.priceEur != null ? fmtEur(Number(d.priceEur), lang) : "", basis: t.basis[String(d.basis ?? "")] ?? "", note: d.note ? ` ${String(d.note)}` : "",
      buyer: String(d.buyer ?? ""), name: String(d.name ?? ""),
    };
    if (tc.roomEvents[e]) return fill(tc.roomEvents[e], { letter: String(d.letter ?? ""), with: d.letter ? ` · ${fill(t.supplier, { x: String(d.letter) })}` : "" });
    return fill(t.events[e] ?? e, vars);
  };

  return (
    <div className="room">
      <div className="room-head">
        {!guest && <a className="muted small" href={base}>← {t.back}</a>}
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
          {banner}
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
                      <TrustBadge b={o.trust} lang={lang} />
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
            <OfferBox v={v} lang={lang} onDone={setV} act={guest ? "guest" : "partner"} />
          )}

          {v.deal && side !== "us" && (
            <div className="card room-deal">
              <h3>🤝 {side === "customer" ? t.dealTitle : t.dealTitlePartner}</h3>
              <p><b>{fmtEur(v.deal.priceEur, lang)}</b> · {t.basis[v.deal.basis]} · {fill(t.days, { n: v.deal.days })}</p>
              <p className="small">{tokens(v.deal.scope)}</p>
              {v.deal.status === "chosen" ? (
                side === "customer" ? (
                  <>
                    <button className="btn primary" disabled={pending || !open} onClick={() => start(async () => { const r = await orderInRoom(v.room.id, lang); if ("error" in r) setErr(t.failed); else setV(r.view!); })}>{t.placeOrder}</button>
                    <p className="muted small">{t.orderNote}</p>
                  </>
                ) : <p className="muted small">⏱ {t.partnerWait}</p>
              ) : <p className="badge ok">✓ {side === "customer" ? t.ordered : t.partnerOrdered}</p>}
            </div>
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
                  {m.file ? (
                    <div className="room-file">
                      <span className="room-file-name">{m.file.confidential ? "🔒" : "📄"} {tokens(m.text)}</span>
                      <span className="muted small">{Math.max(1, Math.round(m.file.size / 1024))} KB</span>
                      {m.file.url ? <a className="btn sm" href={m.file.url} target="_blank" rel="noopener">{t.download}</a> : <span className="badge warn small">🔒 {tc.locked}</span>}
                      {m.file.confidential && m.file.url && <span className="badge small">🔒 {tc.confidential}</span>}
                      {m.file.url && m.status === "delivered" && !m.own && m.from && (m.file.copies.includes(lang) ? (
                        <a className="btn sm primary" href={`${m.file.url}?lang=${lang}`} target="_blank" rel="noopener">🌐 {fill(t.copy, { lang: langName(lang) })}</a>
                      ) : (
                        <button className="btn sm" disabled={pending} onClick={() => copyFile(m.id)}>{busy === m.id ? t.copying : `🌐 ${fill(t.makeCopy, { lang: langName(lang) })}`}</button>
                      ))}
                    </div>
                  ) : (
                    <div className="room-text">{tokens(orig[m.id] && m.original ? m.original : m.text)}</div>
                  )}
                  {!m.file && m.original && (
                    <div className="room-tr small muted">
                      🌐 {fill(t.trFrom, { lang: langName(m.from) })} · <button className="linklike" onClick={() => setOrig((o) => ({ ...o, [m.id]: !o[m.id] }))}>{orig[m.id] ? t.showTranslation : t.showOriginal}</button>
                      {m.check && <span className="badge warn"> {t.trCheck}</span>}
                    </div>
                  )}
                  {!m.file && m.pending && v.translate === "on" && <div className="room-tr small muted">🌐 {t.trPending}</div>}
                  {m.drafted && <div className="small muted">✨ {t.drafted}</div>}
                  {m.shownOther && <div className="room-shown small">→ {tokens(m.shownOther)}</div>}
                  {m.status === "held" && <div className="room-held small">⏳ {fill(t.held, { reasons: m.risk.map((r) => t.risks[r] ?? r).join(", ") })}</div>}
                  {m.status === "rejected" && <div className="room-rej small">✋ {t.rejected}{m.note ? ` ${m.note}` : ""}</div>}
                </div>
              ),
            )}
            <div ref={end} />
          </div>
          {side !== "us" && <p className="room-trnote small muted">🌐 {v.translate === "on" ? fill(t.trOn, { lang: langName(lang) }) : v.translate === "paid" ? t.trPaid : t.trOff}</p>}

          {open ? (
            <div className="room-compose">
              {side !== "partner" && v.room.kind === "request" && v.suppliers.length > 0 && (
                <select className="small" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t.toAll}>
                  <option value="">{t.toAll}</option>
                  {v.suppliers.map((s) => <option key={s.id} value={s.id}>{fill(t.toOne, { x: label(s.label, t) })}</option>)}
                </select>
              )}
              <textarea value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setDrafted(false); }} placeholder={t.placeholder} rows={drafted ? 4 : 2} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <button className="btn primary" disabled={pending || !text.trim()} onClick={send}>{t.send}</button>
              <div className="room-tools">
                <input ref={fileRef} type="file" hidden accept=".pdf,.docx,.odt,.txt,.csv,.md,.html,.xml,.json,.xlsx,.pptx,.png,.jpg,.jpeg,.zip" onChange={(e) => { const f = e.target.files?.[0]; if (f) attach(f); }} />
                <button className="btn sm ghost" disabled={pending} onClick={() => fileRef.current?.click()} title={t.fileHint}>📎 {t.attach}</button>
                {side !== "us" && <label className="small muted room-secret trust-tick"><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> 🔒 {tc.confidential}</label>}
                {side !== "us" && !guest && <button className="btn sm ghost" disabled={pending} onClick={draft}>✨ {busy === "draft" ? t.drafting : t.draft}</button>}
                {drafted && <span className="small muted">{t.draftNote}</span>}
              </div>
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
                  {m.trust && <div><TrustBadge b={m.trust} lang={lang} /></div>}
                </li>
              ))}
            </ul>
          </div>
          {side === "customer" && v.room.kind === "request" && open && v.mission && <GuestInviteBox roomId={v.room.id} lang={lang} />}
          {v.nda.length > 0 && <NdaCard v={v} side={side} act={act} lang={lang} onDone={setV} locked={ndaLocked} />}
          <p className="muted small">🛡️ {t.filterNote}</p>
        </aside>
      </div>
    </div>
  );
}

function OfferBox({ v, lang, onDone, act }: { v: View; lang: string; onDone: (x: View) => void; act: "partner" | "guest" }) {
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
        <form className="offer-form" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await offerInRoom(v.room.id, { priceEur: Number(price), basis, days: Number(days), scope }, lang, act); if ("error" in r) setMsg(t.failed); else { onDone(r.view!); setMsg(t.offerSent); setScope(""); } }); }}>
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

/** The room NDA: who signed, the text, and one click to sign (layer 5 of the trust hub). */
function NdaCard({ v, side, act, lang, onDone, locked }: { v: View; side: Side; act: Act; lang: string; onDone: (x: View) => void; locked?: string }) {
  const t = roomCopy(lang);
  const tc = trustCopy(lang);
  const doc = ndaText(lang);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const mineSigned = (n: View["nda"][number]) => (side === "customer" ? n.customerSigned : n.partnerSigned);
  const toSign = side !== "us" && v.room.status === "open" && v.nda.some((n) => n.status !== "active" && !mineSigned(n));
  const state = (n: View["nda"][number]) => (n.status === "active" ? tc.ndaActive : mineSigned(n) ? tc.ndaMine : (side === "customer" ? n.partnerSigned : n.customerSigned) ? tc.ndaTheirs : tc.ndaNone);
  return (
    <div className="card room-nda">
      <h4>🔏 {tc.ndaTitle}</h4>
      <ul className="small">
        {v.nda.map((n) => (
          <li key={n.memberId}>
            {side !== "partner" && <b>{label(n.label, t)}: </b>}
            <span className={n.status === "active" ? "badge ok" : "muted"}>{state(n)}</span>
          </li>
        ))}
      </ul>
      <details className="small">
        <summary>{tc.ndaRead}</summary>
        <p><b>{doc.title}</b></p>
        <p style={{ whiteSpace: "pre-line" }}>{doc.body}</p>
      </details>
      {toSign && locked && <p className="small muted">🔒 {locked}</p>}
      {toSign && !locked && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); setErr(null); start(async () => { const r = await ndaInRoom(act === "us" ? "customer" : act, v.room.id, name, lang); if ("error" in r) setErr(tc.errors[r.error as string] ?? tc.errors.failed); else onDone(r.view!); }); }}>
          <label className="field small">{tc.ndaName}<input required minLength={3} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="small trust-tick"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> {tc.ndaAgree}</label>
          <button className="btn primary sm" disabled={pending || !agree || name.trim().length < 3}>{side === "customer" && v.nda.length > 1 ? tc.ndaSignAll : tc.ndaSign}</button>
          <p className="muted small">{tc.ndaNote}</p>
        </form>
      )}
      {err && <p className="badge bad">{err}</p>}
    </div>
  );
}
