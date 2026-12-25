"use client";

import { useState, useTransition } from "react";
import { guestCopy, guestLocale } from "@/config/guest-copy";
import { guestDecline, guestEnter, guestInterested } from "./actions";

type Step = "view" | "name" | "code" | "sure" | "declined";

/** The invitation: "interested" → name + terms → code from the email → the room. "Not for me" ends it for good. */
/** seller: a buyer's link (sale room); askEmail: the link carries no address, the person gives the one the code goes to. */
export function GuestJoin({ token, lang, name: invited, email, codeSent, seller, askEmail }: { token: string; lang: string; name: string; email: string; codeSent: boolean; seller?: string | null; askEmail?: boolean }) {
  const c = guestCopy(lang);
  const [typed, setTyped] = useState("");
  const [step, setStep] = useState<Step>(codeSent ? "code" : "view");
  const [name, setName] = useState(invited);
  const [consent, setConsent] = useState(false);
  const [digits, setDigits] = useState("");
  const [demo, setDemo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fail = (e: string) => setErr(c.errors[e] ?? c.errors.failed);
  const askCode = () =>
    start(async () => {
      setErr(null);
      const r = await guestInterested(token, name, consent, askEmail ? typed : undefined);
      if ("error" in r) return fail(r.error as string);
      setDemo(r.demoCode);
      setStep("code");
    });
  const enter = () =>
    start(async () => {
      setErr(null);
      const r = await guestEnter(token, digits);
      if ("error" in r) return fail(r.error as string);
      location.href = `/g/room/${r.roomId}`;
    });
  if (step === "declined") return <div className="card">{seller ? c.buyer.declinedPage.replace("{seller}", seller) : c.declinedPage}</div>;
  return (
    <div className="card stack" style={{ gap: 12 }}>
      {step === "view" && (
        <div className="guest-actions">
          <button className="btn primary" onClick={() => setStep("name")}>{c.interested}</button>
          <button className="btn" onClick={() => setStep("sure")}>{c.notForMe}</button>
        </div>
      )}
      {step === "sure" && (
        <>
          <p className="small">{c.notForMeSure}</p>
          <div className="guest-actions">
            <button className="btn" disabled={pending} onClick={() => start(async () => { const r = await guestDecline(token); if ("error" in r) fail(r.error as string); else setStep("declined"); })}>{c.notForMeConfirm}</button>
            <button className="btn ghost" onClick={() => setStep("view")}>{c.back}</button>
          </div>
        </>
      )}
      {step === "name" && (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); askCode(); }}>
          <label className="field">{c.nameLabel}<input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          {askEmail && <label className="field">{c.buyer.emailLabel}<input type="email" required maxLength={200} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="email" dir="ltr" /></label>}
          <label className="small trust-tick"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> {c.consent} <a href={`/${guestLocale(lang)}/legal`} target="_blank" rel="noopener">{c.privacyLink}</a>.</label>
          <div className="guest-actions">
            <button className="btn primary" disabled={pending || !consent || name.trim().length < 2 || (Boolean(askEmail) && !typed.includes("@"))}>{c.sendCode}</button>
            <button type="button" className="btn ghost" onClick={() => setStep("view")}>{c.back}</button>
          </div>
        </form>
      )}
      {step === "code" && (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); enter(); }}>
          <p className="small">{c.codeSent.replace("{email}", email || typed)}</p>
          {demo && <p className="badge info">{c.demoCode.replace("{code}", demo)}</p>}
          <label className="field">{c.codeLabel}<input className="guest-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required value={digits} onChange={(e) => setDigits(e.target.value)} dir="ltr" /></label>
          <div className="guest-actions">
            <button className="btn primary" disabled={pending || digits.replace(/\D/g, "").length !== 6}>{c.enter}</button>
            <button type="button" className="btn ghost" disabled={pending} onClick={() => (consent ? askCode() : setStep("name"))}>{c.resend}</button>
          </div>
        </form>
      )}
      {err && <p className="badge bad">{err}</p>}
    </div>
  );
}
