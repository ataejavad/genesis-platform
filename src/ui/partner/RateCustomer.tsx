"use client";

import { useState, useTransition } from "react";
import { rateCustomerAction } from "./rate-actions";

/*
 * The supplier's private rating of working with a customer (order loop 2026-12-26). Only our team sees it; the
 * customer never does. Shown on the work page for finished work not rated yet.
 */
const T: Record<string, { title: string; sub: string; note: string; send: string; thanks: string }> = {
  en: { title: "How was working with this customer?", sub: "Private: only our team sees it (clear brief, quick answers, fair checks).", note: "A line for our team (optional)", send: "Send", thanks: "Thank you" },
  it: { title: "Com'è stato lavorare con questo cliente?", sub: "Privato: lo vede solo il nostro team (brief chiaro, risposte rapide, verifiche corrette).", note: "Una riga per il nostro team (facoltativa)", send: "Invia", thanks: "Grazie" },
  de: { title: "Wie war die Zusammenarbeit mit diesem Kunden?", sub: "Vertraulich: nur unser Team sieht es (klares Briefing, schnelle Antworten, faire Prüfungen).", note: "Eine Zeile für unser Team (optional)", send: "Senden", thanks: "Danke" },
  fa: { title: "کار با این مشتری چطور بود؟", sub: "محرمانه: فقط تیم ما می‌بیند (بریف روشن، جواب سریع، بررسی منصفانه).", note: "یک خط برای تیم ما (اختیاری)", send: "بفرست", thanks: "ممنون" },
};

export function RateCustomer({ projectId, label, lang }: { projectId: string; label: string; lang: string }) {
  const t = T[lang.slice(0, 2)] ?? T.en;
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const [busy, go] = useTransition();
  if (done) return <p className="small muted">{label}: {t.thanks}</p>;
  return (
    <div className="card stack small">
      <b>{label} · {t.title}</b>
      <span className="muted">{t.sub}</span>
      <div className="row" style={{ gap: 4 }} role="radiogroup" aria-label={t.title}>
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} className={`btn sm${stars >= n ? " primary" : ""}`} onClick={() => setStars(n)}>{n}</button>)}
      </div>
      <input placeholder={t.note} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn sm primary" disabled={busy || !stars} onClick={() => go(async () => { const r = await rateCustomerAction(projectId, stars, note); if (r.ok) setDone(true); })}>{t.send}</button>
    </div>
  );
}
