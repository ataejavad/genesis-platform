"use client";

import { useState } from "react";
import type { PersonaPublicCopy } from "@/config/persona-public-copy";

/** "Start your Persona, free" as a short conversation: one question at a time (no long form). */
export function StartPersona({ c, brand, locale, country, industries, industry0 }: { c: PersonaPublicCopy["start"]; brand: string; locale: string; country: string; industries: { slug: string; name: string }[]; industry0: string | null }) {
  const [step, setStep] = useState(0);
  const [a, setA] = useState({ company: "", website: "", industry: industry0, email: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const STEPS = ["company", "website", "industry", "email"] as const;
  const key = STEPS[step];
  const valid = key === "company" ? a.company.trim().length >= 2 : key === "email" ? /.+@.+\..+/.test(a.email) && consent : true;
  if (state === "sent") return <p className="lp-net-sent" role="status">✓ {c.sent}</p>;
  const next = async (e: React.FormEvent<HTMLFormElement>) => {
    if (step < STEPS.length - 1) return setStep(step + 1);
    setState("sending");
    const phone = (new FormData(e.currentTarget).get("phone") as string) || undefined;
    const res = await fetch("/api/v1/persona/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ company: a.company, website: a.website, industry: a.industry, email: a.email, country, locale, consent: true, consentText: c.consent.replace("{brand}", brand), phone }) }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
  };
  return (
    <form className="lp-qc lp-mk-list" onSubmit={(e) => { e.preventDefault(); if (valid) void next(e); }}>
      <p className="lp-mk-step">{step + 1} / {STEPS.length}</p>
      <label className="q" htmlFor={`ps-${key}`}>{c.steps[key]}</label>
      {key === "company" && <div className="field"><input id="ps-company" autoFocus autoComplete="organization" maxLength={120} value={a.company} onChange={(e) => setA({ ...a, company: e.target.value })} /></div>}
      {key === "website" && <div className="field"><input id="ps-website" autoFocus inputMode="url" autoComplete="url" maxLength={300} placeholder={c.steps.websiteHint} value={a.website} onChange={(e) => setA({ ...a, website: e.target.value })} /></div>}
      {key === "industry" && (
        <div className="chips" id="ps-industry">
          {industries.map((x) => <button key={x.slug} type="button" className={`chip ${a.industry === x.slug ? "on" : ""}`} aria-pressed={a.industry === x.slug} onClick={() => setA({ ...a, industry: x.slug })}>{x.name}</button>)}
          <button type="button" className={`chip ${!a.industry ? "on" : ""}`} aria-pressed={!a.industry} onClick={() => setA({ ...a, industry: null })}>{c.steps.industryNone}</button>
        </div>
      )}
      {key === "email" && (
        <>
          <div className="field"><input id="ps-email" type="email" autoFocus autoComplete="email" value={a.email} onChange={(e) => setA({ ...a, email: e.target.value })} /></div>
          <label className="lp-net-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{c.consent.replace("{brand}", brand)}</span></label>
          <input name="phone" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
        </>
      )}
      {state === "error" && <p className="err" role="alert">{c.error}</p>}
      <div className="acts">
        {step > 0 && <button type="button" className="lp-btn ghost sm" onClick={() => setStep(step - 1)}>← {c.back}</button>}
        {key === "website" && !a.website.trim() && <button type="button" className="lp-btn ghost sm" onClick={() => setStep(step + 1)}>{c.skip}</button>}
        <button className="lp-btn or sm" disabled={!valid || state === "sending"}>{key === "email" ? c.send : `${c.next} →`}</button>
      </div>
    </form>
  );
}
