"use client";

import { useState, useTransition } from "react";
import { fmtEur } from "@/config/portal-copy";
import { roomCopy } from "@/config/room-copy";
import { newMission } from "./actions";

const BUDGETS = [1000, 5000, 20000];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

/** In-flow card (Cloudscape pattern): the need prefilled from the chat, the limits as one-tap chips, one start button. */
export function MissionCard({ need: start0, lang }: { need: string; lang: string }) {
  const t = roomCopy(lang);
  const [need, setNeed] = useState(start0);
  const [budget, setBudget] = useState<number | null>(null);
  const [days, setDays] = useState<number>(30);
  const [done, setDone] = useState<{ text: string; href: string } | null>(null);
  const [err, setErr] = useState(false);
  const [pending, start] = useTransition();
  if (done)
    return (
      <div className="card mission-card">
        <p>✅ {done.text}</p>
        <a className="btn sm" href={done.href}>{t.open} →</a>
      </div>
    );
  return (
    <div className="card mission-card">
      <label className="small"><b>{t.mission.needLabel}</b>
        <textarea rows={3} value={need} placeholder={t.mission.needPh} onChange={(e) => setNeed(e.target.value)} />
      </label>
      <div className="small"><b>{t.mission.budgetLabel}</b>
        <div className="wchoices">
          {BUDGETS.map((b) => <button key={b} type="button" className={`chip${budget === b ? " on" : ""}`} onClick={() => setBudget(b)}>{fill(t.budget, { eur: fmtEur(b, lang) })}</button>)}
          <button type="button" className={`chip${budget === null ? " on" : ""}`} onClick={() => setBudget(null)}>{t.mission.noLimit}</button>
        </div>
      </div>
      <div className="small"><b>{t.mission.whenLabel}</b>
        <div className="wchoices">
          {t.mission.when.map(([l, d]) => <button key={l} type="button" className={`chip${days === d ? " on" : ""}`} onClick={() => setDays(d)}>{l}</button>)}
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn primary" disabled={pending || need.trim().length < 8} onClick={() => start(async () => {
          setErr(false);
          const r = await newMission({ need, maxPriceEur: budget, days: days || null });
          if ("error" in r) setErr(true);
          else setDone({ text: r.invited ? fill(t.mission.started, { n: r.invited }) : t.mission.startedNone, href: r.roomId ? `/portal/rooms/${r.roomId}` : "/portal/rooms?tab=missions" });
        })}>🎯 {t.mission.start}</button>
        {err && <span className="badge bad">{t.failed}</span>}
      </div>
      <p className="muted small">🛡️ {t.filterNote}</p>
    </div>
  );
}
