"use client";

import { useState } from "react";
import type { BuySellCopy } from "@/config/buy-sell-copy";

/**
 * Early access (buyers) or waiting list (sellers) for "Buy smarter, get found": one email and explicit consent,
 * stored as a lead with hook buy-sell-buyer|buy-sell-seller (double opt-in email, same flow as hub hooks).
 */
export function JoinList({ copy, hook, brand, locale, country }: { copy: BuySellCopy["join"]; hook: string; brand: string; locale: string; country: string }) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "consent">("idle");
  const consentText = copy.consent.replace("{brand}", brand);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!consent) return setState("consent");
    setState("sending");
    const res = await fetch("/api/v1/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, industry: "any", country, locale, hook, consent: true, consentText, website: (new FormData(e.currentTarget).get("website") as string) || undefined }),
    }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
  }

  if (state === "sent") return <p className="badge ok" role="status">✓ {copy.sent}</p>;
  return (
    <form onSubmit={send} className="hook-form">
      <div className="row">
        <label className="sr-only" htmlFor={`${hook}-email`}>{copy.email}</label>
        <input id={`${hook}-email`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={copy.email} className="ltr" style={{ flex: 1, minWidth: 200 }} />
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", opacity: 0 }} />
        <button className="btn sm" disabled={state === "sending"}>{copy.send}</button>
      </div>
      <label className="small check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> {consentText}</label>
      {state === "consent" && <p className="small" style={{ color: "var(--bad)" }} role="alert">{copy.consentNeeded}</p>}
      {state === "error" && <p className="small" style={{ color: "var(--bad)" }} role="alert">{copy.error}</p>}
    </form>
  );
}
