"use client";

import { useState } from "react";
import type { MarketplaceCopy } from "@/config/marketplace-copy";
import type { PersonaPublicCopy } from "@/config/persona-public-copy";
import { type CardData, RequestForm } from "./MarketplaceClient";

type Msg = { role: "user" | "assistant"; text: string };

/** Ask a company's Persona: short answers from its public facts, and a request to the company one tap away. */
export function PersonaAsk({ c, mc, card, brand, locale }: { c: PersonaPublicCopy; mc: MarketplaceCopy; card: CardData; brand: string; locale: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [req, setReq] = useState(false);
  const fill = (s: string) => s.replaceAll("{company}", card.name);
  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    const next = [...msgs, { role: "user" as const, text: t }];
    setMsgs(next);
    setQ("");
    setBusy(true);
    const res = await fetch("/api/v1/marketplace/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ persona: card.id, locale, transcript: next.slice(-10) }) }).catch(() => null);
    const data = res?.ok ? ((await res.json()) as { reply: string; request: boolean }) : null;
    setMsgs([...next, { role: "assistant", text: data?.reply ?? c.error }]);
    setBusy(false);
  };
  return (
    <div className="lp-pa">
      <div className="lp-pa-log" aria-live="polite">
        <p className="lp-pa-note">🤖 {fill(c.disclosure)}</p>
        {msgs.map((m, i) => <p key={i} className={`lp-pa-msg ${m.role}`}>{m.text}</p>)}
        {busy && <p className="lp-pa-msg assistant muted">{c.thinking}</p>}
      </div>
      {!msgs.length && <div className="chips">{c.chips.map((x) => <button key={x} type="button" className="chip" onClick={() => ask(x)}>{x}</button>)}</div>}
      <form className="lp-pa-form" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
        <input value={q} maxLength={1000} placeholder={c.placeholder} aria-label={fill(c.askTitle)} onChange={(e) => setQ(e.target.value)} />
        <button className="lp-btn or sm" disabled={busy || !q.trim()}>{c.send}</button>
      </form>
      <div className="lp-pa-req">
        {req ? <RequestForm c={mc} card={card} brand={brand} locale={locale} onClose={() => setReq(false)} /> : <button type="button" className="lp-btn ghost sm" onClick={() => setReq(true)}>{fill(c.requestCta)} →</button>}
      </div>
    </div>
  );
}
