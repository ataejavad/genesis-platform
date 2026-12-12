"use client";

import Link from "next/link";
import { useState } from "react";
import type { CustomCopy } from "@/config/custom-copy";
import { OUTCOMES, SIZES, TIMINGS, type Outcome, type Size, type Timing } from "@/lib/custom-fit";
import { track } from "./track";

/*
 * "A dedicated solution for your company" (Javad 2026-12-12): one question at a time with answer buttons (no forms,
 * conversation-first rule), the problem in the company's own words, then an email with consent. The server shows a
 * listed solution at once when one covers the problem; everything else gets a person's answer within a working day.
 */

type Option = { id: string; label: string };
type Props = {
  locale: string;
  c: CustomCopy;
  brand: string;
  /** the five solution groups, named in the page language */
  areas: Option[];
  /** live trades (industry rows), named in the page language */
  trades: Option[];
  /** preselected trade (the visitor's industry) */
  industry?: string;
  /** where the visitor came from, for analytics */
  from: string;
};

type Answers = { area?: string; problem: string; outcome?: Outcome; size?: Size; industry?: string; industryText: string; timing?: Timing };
const TOTAL = 7;

export function CustomIntake({ locale, c, brand, areas, trades, industry, from }: Props) {
  const q = c.intake;
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Answers>({ problem: "", industryText: "", industry });
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ match: { name: string; href: string } | null } | null>(null);
  const consentText = q.consent.replace("{brand}", brand);

  const go = (n: number) => {
    setErr(null);
    if (step === 0 && n === 1) track("custom_start", { from });
    setStep(n);
  };
  const choose = <K extends keyof Answers>(k: K, v: Answers[K]) => {
    setA((x) => ({ ...x, [k]: v }));
    go(step + 1);
  };

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return setErr(q.error);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/v1/custom-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale, area: a.area, problem: a.problem, outcome: a.outcome, size: a.size, industry: a.industry ?? "other", industryText: a.industryText || undefined, timing: a.timing, email, company: company || undefined, consent: true, consentText, website: "" }),
      });
      if (r.status === 429) throw new Error("rate");
      if (!r.ok) throw new Error(String(r.status));
      const out = (await r.json()) as { match: { name: string; href: string } | null };
      track("custom_sent", { from, area: a.area, outcome: a.outcome, match: !!out.match });
      setDone({ match: out.match });
    } catch (x) {
      setErr((x as Error).message === "rate" ? q.tooMany : q.error);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className="cs-card" aria-live="polite">
        <span className="cs-seal" aria-hidden="true">✓</span>
        <h3>{c.done.title}</h3>
        <p>{c.done.body}</p>
        {done.match && (
          <div className="cs-match">
            <p>{c.done.matched}</p>
            <Link className="lp-btn or sm" href={done.match.href}>{c.done.matchedCta}: {done.match.name} →</Link>
          </div>
        )}
        <button type="button" className="cs-link" onClick={() => { setDone(null); setA({ problem: "", industryText: "", industry }); setStep(0); }}>{c.done.again}</button>
      </div>
    );

  if (step === 0)
    return (
      <div className="cs-card cs-start">
        <h3>{q.title}</h3>
        <ol className="cs-mini">{c.steps.map((s) => <li key={s.t}>{s.t}</li>)}</ol>
        <button type="button" className="lp-btn or" onClick={() => go(1)}>{c.cta} →</button>
      </div>
    );

  const chips = (opts: Option[], k: keyof Answers) => (
    <div className="cs-chips" role="group">
      {opts.map((o) => (
        <button key={o.id} type="button" className={`cs-chip ${a[k] === o.id ? "on" : ""}`} aria-pressed={a[k] === o.id} onClick={() => choose(k, o.id as never)}>{o.label}</button>
      ))}
    </div>
  );

  return (
    <div className="cs-card">
      <div className="cs-top">
        <span>{q.progress.replace("{n}", String(step)).replace("{total}", String(TOTAL))}</span>
        <div className="cs-bar" aria-hidden="true"><i style={{ width: `${(step / TOTAL) * 100}%` }} /></div>
      </div>
      {step === 1 && (<><h3 id="cs-q">{q.area}</h3>{chips([...areas, { id: "other", label: q.areaOther }], "area")}</>)}
      {step === 2 && (
        <form onSubmit={(e) => { e.preventDefault(); if (a.problem.trim().length >= 15) go(3); }}>
          <label htmlFor="cs-problem"><h3>{q.problem}</h3></label>
          <textarea id="cs-problem" rows={5} maxLength={3000} placeholder={q.problemHint} value={a.problem} onChange={(e) => setA((x) => ({ ...x, problem: e.target.value }))} autoFocus />
          <div className="cs-nav"><button type="button" className="cs-link" onClick={() => go(1)}>← {q.back}</button><button className="lp-btn or sm" disabled={a.problem.trim().length < 15}>{q.next} →</button></div>
        </form>
      )}
      {step === 3 && (<><h3>{q.outcome}</h3>{chips(OUTCOMES.map((o) => ({ id: o, label: q.outcomes[o] })), "outcome")}</>)}
      {step === 4 && (<><h3>{q.size}</h3>{chips(SIZES.map((s) => ({ id: s, label: q.sizes[s] })), "size")}</>)}
      {step === 5 && (
        <>
          <h3>{q.trade}</h3>
          <div className="cs-chips" role="group">
            {trades.map((t) => <button key={t.id} type="button" className={`cs-chip ${a.industry === t.id ? "on" : ""}`} aria-pressed={a.industry === t.id} onClick={() => choose("industry", t.id)}>{t.label}</button>)}
            <button type="button" className={`cs-chip ${a.industry === "other" ? "on" : ""}`} aria-pressed={a.industry === "other"} onClick={() => setA((x) => ({ ...x, industry: "other" }))}>{q.tradeOther}</button>
          </div>
          {a.industry === "other" && (
            <form className="cs-inline" onSubmit={(e) => { e.preventDefault(); go(6); }}>
              <input aria-label={q.tradeOtherHint} placeholder={q.tradeOtherHint} maxLength={80} value={a.industryText} onChange={(e) => setA((x) => ({ ...x, industryText: e.target.value }))} autoFocus />
              <button className="lp-btn or sm">{q.next} →</button>
            </form>
          )}
        </>
      )}
      {step === 6 && (<><h3>{q.timing}</h3>{chips(TIMINGS.map((t) => ({ id: t, label: q.timings[t] })), "timing")}</>)}
      {step === 7 && (
        <form onSubmit={send}>
          <h3>{q.contact}</h3>
          <div className="cs-fields">
            <input type="email" required autoComplete="email" aria-label={q.email} placeholder={q.email} value={email} onChange={(e) => setEmail(e.target.value)} />
            <input autoComplete="organization" aria-label={q.company} placeholder={q.company} maxLength={120} value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="cs-hp" aria-hidden="true" />
          <label className="cs-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{consentText}</span></label>
          <div className="cs-nav"><button type="button" className="cs-link" onClick={() => go(6)}>← {q.back}</button><button className="lp-btn or" disabled={busy || !consent}>{busy ? q.sending : q.send}</button></div>
        </form>
      )}
      {step !== 2 && step !== 7 && step > 1 && <div className="cs-nav"><button type="button" className="cs-link" onClick={() => go(step - 1)}>← {q.back}</button></div>}
      {err && <p className="cs-err" role="alert">{err}</p>}
    </div>
  );
}
