"use client";

import { useRef, useState } from "react";
import type { InvestorsCopy } from "@/config/investors-copy";
import { INVESTOR_KINDS, type InvestorKind } from "@/lib/investor-kinds";
import { track } from "./track";

/*
 * Investors page, "ways to work with us" + "register interest" (phase A). No form up front (conversation-first rule):
 * the visitor picks one of the four ways, then leaves name and email with consent. No amount, price or share is
 * asked anywhere: this is interest, not an offer (src/server/investors.ts).
 */

type Props = { locale: string; c: InvestorsCopy; brand: string };

export function InvestorInterest({ locale, c, brand }: Props) {
  const q = c.intake;
  const [kind, setKind] = useState<InvestorKind | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const consentText = q.consent.replace("{brand}", brand);

  const choose = (k: InvestorKind) => {
    setKind(k);
    setErr(null);
    track("investor_kind", { kind: k });
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!kind || !consent) return setErr(q.error);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/v1/investors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale, kind, name, email, company: company || undefined, message: message || undefined, consent: true, consentText, website: "" }),
      });
      if (r.status === 429) throw new Error("rate");
      if (!r.ok) throw new Error(String(r.status));
      track("investor_sent", { kind });
      setDone(true);
    } catch (x) {
      setErr((x as Error).message === "rate" ? q.tooMany : q.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="iv-ways" role="group" aria-label={q.kind}>
        {INVESTOR_KINDS.map((k) => {
          const w = c.ways.items[k];
          return (
            <button key={k} type="button" className={`iv-way ${kind === k ? "on" : ""}`} aria-pressed={kind === k} onClick={() => choose(k)}>
              <span className="when">{w.when}</span>
              <b>{w.t}</b>
              <span className="d">{w.d}</span>
              <span className="go">{q.title} →</span>
            </button>
          );
        })}
      </div>

      <div ref={formRef} id="interest" className="iv-form">
        {done ? (
          <div className="cs-card" aria-live="polite">
            <span className="cs-seal" aria-hidden="true">✓</span>
            <h3>{q.done.title}</h3>
            <p>{q.done.body}</p>
          </div>
        ) : (
          <div className="cs-card">
            <h3>{q.title}</h3>
            <p>{q.sub}</p>
            {!kind ? (
              <>
                <p className="iv-ask"><b>{q.kind}</b></p>
                <div className="cs-chips" role="group">
                  {INVESTOR_KINDS.map((k) => <button key={k} type="button" className="cs-chip" onClick={() => choose(k)}>{c.ways.items[k].t}</button>)}
                </div>
              </>
            ) : (
              <form onSubmit={send}>
                <div className="cs-chips" role="group" aria-label={q.kind}>
                  {INVESTOR_KINDS.map((k) => <button key={k} type="button" className={`cs-chip ${kind === k ? "on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{c.ways.items[k].t}</button>)}
                </div>
                <div className="cs-fields" style={{ marginTop: 14 }}>
                  <input type="text" required minLength={2} maxLength={120} autoComplete="name" aria-label={q.name} placeholder={q.name} value={name} onChange={(e) => setName(e.target.value)} />
                  <input type="email" required maxLength={200} autoComplete="email" aria-label={q.email} placeholder={q.email} value={email} onChange={(e) => setEmail(e.target.value)} />
                  <input type="text" maxLength={120} autoComplete="organization" aria-label={q.company} placeholder={q.company} value={company} onChange={(e) => setCompany(e.target.value)} />
                  <label htmlFor="iv-msg" className="iv-label">{q.message}</label>
                  <textarea id="iv-msg" rows={4} maxLength={2000} placeholder={q.messageHint} value={message} onChange={(e) => setMessage(e.target.value)} />
                </div>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" className="cs-hp" aria-hidden="true" />
                <label className="cs-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{consentText}</span></label>
                <div className="cs-nav">
                  <button type="button" className="cs-link" onClick={() => setKind(null)}>← {q.back}</button>
                  <button className="lp-btn or" disabled={busy || !consent}>{busy ? q.sending : q.send}</button>
                </div>
              </form>
            )}
            {err && <p className="cs-err" role="alert">{err}</p>}
          </div>
        )}
      </div>
    </>
  );
}
