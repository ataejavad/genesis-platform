"use client";

import { useState, useTransition } from "react";
import { guestCopy } from "@/config/guest-copy";
import { guestRoomCode, guestRoomEnter } from "./actions";

/** Back in the room on a new device or after 7 days: the invited email, then a code. */
export function GuestSignIn({ roomId, lang }: { roomId: string; lang: string }) {
  const c = guestCopy(lang);
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState("");
  const [sent, setSent] = useState(false);
  const [demo, setDemo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fail = (e: string) => setErr(c.errors[e] ?? c.errors.failed);
  return (
    <div className="card stack" style={{ gap: 10 }}>
      <h1 style={{ margin: 0, fontSize: 22 }}>{c.signinTitle}</h1>
      <p className="small muted" style={{ margin: 0 }}>{c.signinLead}</p>
      {!sent ? (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); start(async () => { setErr(null); const r = await guestRoomCode(roomId, email); if ("error" in r) return fail(r.error as string); setDemo(r.demoCode); setSent(true); }); }}>
          <label className="field">{c.emailLabel}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" dir="ltr" /></label>
          <button className="btn primary" disabled={pending}>{c.sendCode}</button>
        </form>
      ) : (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); start(async () => { setErr(null); const r = await guestRoomEnter(roomId, email, digits); if ("error" in r) return fail(r.error as string); location.reload(); }); }}>
          <p className="small">{c.signinSent}</p>
          {demo && <p className="badge info">{c.demoCode.replace("{code}", demo)}</p>}
          <label className="field">{c.codeLabel}<input className="guest-code" inputMode="numeric" autoComplete="one-time-code" required value={digits} onChange={(e) => setDigits(e.target.value)} dir="ltr" /></label>
          <button className="btn primary" disabled={pending || digits.replace(/\D/g, "").length !== 6}>{c.enter}</button>
        </form>
      )}
      {err && <p className="badge bad">{err}</p>}
    </div>
  );
}
