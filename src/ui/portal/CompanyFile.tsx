"use client";

import { useRef, useState, useTransition } from "react";
import type { PersonaCopy } from "@/config/persona-copy";
import { askModule, askPersonaMine, claimFile, decideFact, decideWork, feedPersona, keepAllFacts, publishMine, setPublic, withdrawMine } from "./actions";

/** "Yes, this is us" under a file we seeded from public information. */
export function ClaimButton({ c }: { c: PersonaCopy }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return done ? <span className="badge ok" role="status">✓ {c.claimed}</span> : (
    <button className="btn sm primary" disabled={pending} onClick={() => start(async () => setDone((await claimFile()).ok))}>{c.claim}</button>
  );
}

/** "I'm interested" on a module slot that is available or coming. */
export function ModuleAsk({ id, c }: { id: string; c: PersonaCopy }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return done ? <span className="badge ok" role="status">✓ {c.sent}</span> : (
    <button className="btn sm" disabled={pending} onClick={() => start(async () => setDone((await askModule(id)).ok))}>{c.interested}</button>
  );
}

/** A manager's buttons on suggested work: the brain never assigns by itself. */
export function TaskButtons({ id, status, c }: { id: string; status: string; c: PersonaCopy }) {
  const [state, setState] = useState(status);
  const [pending, start] = useTransition();
  const go = (d: "accept" | "drop" | "done") => start(async () => { if ((await decideWork(id, d)).ok) setState(d === "accept" ? "open" : d); });
  if (state === "done" || state === "drop") return <span className="badge ok" role="status">✓</span>;
  return (
    <div className="row" style={{ gap: 6 }}>
      {state === "suggested" && <button className="btn sm primary" disabled={pending} onClick={() => go("accept")}>{c.accept}</button>}
      {state === "suggested" && <button className="btn sm" disabled={pending} onClick={() => go("drop")}>{c.drop}</button>}
      {state === "open" && <><span className="badge ai">{c.open}</span><button className="btn sm" disabled={pending} onClick={() => go("done")}>{c.done}</button></>}
    </div>
  );
}

/** One box: a website, a few lines, or a file. The Persona reads it and suggests facts (nothing is kept without the customer). */
export function FeedBox({ c }: { c: PersonaCopy }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const go = () =>
    start(async () => {
      const fd = new FormData();
      fd.set("text", text);
      if (file) fd.set("file", file);
      const r = await feedPersona(fd);
      if ("error" in r) return setMsg({ ok: false, text: c.feed.failed });
      setText("");
      setFile(null);
      if (input.current) input.current.value = "";
      setMsg(r.status === "team" ? { ok: true, text: c.feed.team } : r.status === "failed" ? { ok: false, text: c.feed.failed } : r.suggested ? { ok: true, text: c.feed.done.replace("{n}", String(r.suggested)) } : { ok: false, text: c.feed.none });
    });
  return (
    <div className="stack" style={{ gap: 8 }}>
      <textarea rows={2} value={text} placeholder={c.feed.placeholder} aria-label={c.feed.title} onChange={(e) => setText(e.target.value)} style={{ width: "100%" }} />
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <label className="btn sm" style={{ cursor: "pointer" }}>
          📎 {file ? file.name : c.feed.attach}
          <input ref={input} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <span className="spacer" />
        <button className="btn sm primary" disabled={pending || (!text.trim() && !file)} onClick={go}>{pending ? c.feed.reading : c.feed.go}</button>
      </div>
      <div className="small muted">{c.feed.hint}</div>
      {msg && <div className={`callout small ${msg.ok ? "" : "warn"}`} role="status">{msg.ok ? "✓ " : ""}{msg.text}</div>}
    </div>
  );
}

/** A suggested fact: keep / not right, and public or private. */
export function SuggestionButtons({ id, visibility, c }: { id: string; visibility: string; c: PersonaCopy }) {
  const [vis, setVis] = useState(visibility === "public" ? "public" : "private");
  const [state, setState] = useState<"open" | "keep" | "drop">("open");
  const [pending, start] = useTransition();
  if (state !== "open") return <span className={`badge ${state === "keep" ? "ok" : "gray"}`} role="status">{state === "keep" ? `✓ ${c.suggest.keep}` : c.suggest.drop}</span>;
  return (
    <div className="row" style={{ gap: 6 }}>
      <button className="btn sm" aria-pressed={vis === "public"} title={vis === "public" ? c.suggest.public : c.suggest.private} onClick={() => setVis(vis === "public" ? "private" : "public")}>{vis === "public" ? c.suggest.public : c.suggest.private}</button>
      <button className="btn sm primary" disabled={pending} onClick={() => start(async () => { if ((await decideFact(id, "keep", vis as "public" | "private")).ok) setState("keep"); })}>{c.suggest.keep}</button>
      <button className="btn sm" disabled={pending} onClick={() => start(async () => { if ((await decideFact(id, "drop")).ok) setState("drop"); })}>{c.suggest.drop}</button>
    </div>
  );
}

export function KeepAll({ c }: { c: PersonaCopy }) {
  const [pending, start] = useTransition();
  return <button className="btn sm" disabled={pending} onClick={() => start(async () => { await keepAllFacts(); })}>✓ {c.suggest.keepAll}</button>;
}

/** 🌐 / 🔒 on a kept fact. */
export function PublicToggle({ id, on, c }: { id: string; on: boolean; c: PersonaCopy }) {
  const [v, setV] = useState(on);
  const [pending, start] = useTransition();
  return (
    <button className="btn sm ghost" style={{ padding: "0 6px" }} disabled={pending} aria-pressed={v} title={v ? c.suggest.public : c.suggest.private} onClick={() => start(async () => { if ((await setPublic(id, !v)).ok) setV(!v); })}>
      {v ? "🌐" : "🔒"}
    </button>
  );
}

/** Persona is the paid level 5 (Javad 2026-12-13): without the plan the company asks for it instead of publishing. */
export function AskPersona({ c, asked }: { c: PersonaCopy; asked: boolean }) {
  const [done, setDone] = useState(asked);
  const [pending, start] = useTransition();
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="small">{c.outside.paid}</div>
      {done ? <div className="small" role="status">{c.outside.asked}</div>
        : <div><button className="btn sm primary" disabled={pending} onClick={() => start(async () => { if ((await askPersonaMine()).ok) setDone(true); })}>{c.outside.ask}</button></div>}
    </div>
  );
}

/** Show the Persona on the Persona Marketplace (consent + where requests go), update it, or take it off. */
export function PublishBox({ c, brand, email0, status, canPublish }: { c: PersonaCopy; brand: string; email0: string; status: string | null; canPublish: boolean }) {
  const [email, setEmail] = useState(email0);
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const consentText = c.outside.consent.replace("{brand}", brand);
  const live = status === "live" || status === "pending";
  return (
    <div className="stack" style={{ gap: 8 }}>
      {!canPublish && <div className="small muted">{c.outside.needOffer}</div>}
      {canPublish && (
        <>
          <label className="small">{c.outside.email}<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: "100%" }} /></label>
          <label className="small" style={{ display: "flex", flexWrap: "nowrap", gap: 8, alignItems: "flex-start" }}><input type="checkbox" style={{ width: "auto", flex: "none", marginTop: 3 }} checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{consentText}</span></label>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm primary" disabled={pending || !consent || !email.includes("@")} onClick={() => start(async () => setMsg((await publishMine(email, consentText)).ok ? c.outside.sent : c.outside.error))}>{live ? c.outside.update : c.outside.publish}</button>
            {live && <button className="btn sm" disabled={pending} onClick={() => start(async () => setMsg((await withdrawMine()).ok ? c.outside.sent : c.outside.error))}>{c.outside.withdraw}</button>}
          </div>
        </>
      )}
      {msg && <div className="small" role="status">{msg}</div>}
    </div>
  );
}
