"use client";

import { useState, useTransition } from "react";
import { guestCopy } from "@/config/guest-copy";
import { SKILLS } from "@/server/partner-rules";
import { guestCreateAccount } from "./actions";

/** On top of the guest's room: what they can do as a guest, and "create my account" at the deal. */
export function GuestBanner({ lang, status, chosen, country, seller }: { lang: string; status: "guest" | "applied"; chosen: boolean; country: string; seller?: string | null }) {
  const c = guestCopy(lang);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(status === "applied");
  const [password, setPassword] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [cc, setCc] = useState(country);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // a buyer talking with a company that sells: no supplier account here (a buyer's account comes with an order)
  if (seller) return <div className="guest-banner"><p>👋 {c.buyer.banner.replace("{seller}", seller)}</p></div>
  if (done) return <div className="guest-banner"><p>⏳ {status === "applied" ? c.bannerApplied : c.accountDone}</p></div>;
  return (
    <div className={`guest-banner${chosen ? " chosen" : ""}`}>
      <p>{chosen ? `✅ ${c.bannerChosen}` : `👋 ${c.bannerGuest}`}</p>
      {!open && <button className={`btn sm ${chosen ? "primary" : ""}`} onClick={() => setOpen(true)}>{c.createAccount}</button>}
      {open && (
        <form className="stack" style={{ gap: 8, width: "100%" }} onSubmit={(e) => { e.preventDefault(); setErr(null); start(async () => { const r = await guestCreateAccount({ password, skills, country: cc }); if ("error" in r) setErr(c.accountErrors[r.error as string] ?? c.accountErrors.failed); else setDone(true); }); }}>
          <b>{c.accountTitle}</b>
          <p className="small muted" style={{ margin: 0 }}>{c.accountLead}</p>
          <label className="field small">{c.password}<input type="password" required minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
          <span className="small">{c.skills}</span>
          <div className="guest-skills">
            {SKILLS.map((s) => (
              <label key={s.id}><input type="checkbox" checked={skills.includes(s.id)} onChange={(e) => setSkills((x) => (e.target.checked ? [...x, s.id] : x.filter((y) => y !== s.id)))} />{(s.label as Record<string, string>)[lang] ?? s.label.en}</label>
            ))}
          </div>
          <label className="field small" style={{ maxWidth: 220 }}>{c.country}<input required maxLength={2} minLength={2} value={cc} onChange={(e) => setCc(e.target.value.toUpperCase())} dir="ltr" /></label>
          <div className="guest-actions">
            <button className="btn primary sm" disabled={pending || password.length < 12 || !skills.length || cc.length !== 2}>{c.accountSubmit}</button>
            <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>{c.back}</button>
          </div>
          {err && <p className="badge bad">{err}</p>}
        </form>
      )}
    </div>
  );
}
