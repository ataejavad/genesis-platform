"use client";

import { useState } from "react";
import type { NetworkCopy } from "@/config/network-copy";

const SIDES = ["offer", "find", "both"] as const;

/**
 * Persona Marketplace waiting list (Javad 2026-12-11): which side the company wants, a work email and explicit consent
 * (unticked by default; the exact sentence is stored). Double opt-in email follows, then CRM (src/server/persona-network.ts).
 */
export function NetworkJoin({ c, brand, locale, country, industry }: { c: NetworkCopy; brand: string; locale: string; country: string; industry: string | null }) {
  const [side, setSide] = useState<(typeof SIDES)[number]>("offer");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "consent">("idle");
  const consentText = c.consent.replace("{brand}", brand);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!consent) return setState("consent");
    setState("sending");
    const res = await fetch("/api/v1/persona-network", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, side, industry, country, locale, consent: true, consentText, website: (new FormData(e.currentTarget).get("website") as string) || undefined }),
    }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
  }

  if (state === "sent") return <p className="lp-net-sent" role="status">✓ {c.sent}</p>;
  return (
    <form className="lp-qc lp-net-form" onSubmit={send}>
      <p className="lp-net-label" id="net-side">{c.sideLabel}</p>
      <div className="chips" role="radiogroup" aria-labelledby="net-side">
        {SIDES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={s === side} className={`chip ${s === side ? "on" : ""}`} onClick={() => setSide(s)}>{c.sides[s]}</button>
        ))}
      </div>
      <div className="field" style={{ marginTop: 14 }}>
        <input type="email" required autoComplete="email" placeholder={c.email} aria-label={c.email} value={email} onChange={(e) => setEmail(e.target.value)} />
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", opacity: 0, flex: "none", padding: 0 }} />
        <button className="lp-btn or" disabled={state === "sending"}>{c.send}</button>
      </div>
      <label className="lp-net-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{consentText}</span></label>
      {state === "consent" && <p className="err" role="alert">{c.consentNeeded}</p>}
      {state === "error" && <p className="err" role="alert">{c.error}</p>}
    </form>
  );
}
