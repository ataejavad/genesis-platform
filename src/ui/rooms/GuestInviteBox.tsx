"use client";

import { useEffect, useState, useTransition } from "react";
import { guestCopy } from "@/config/guest-copy";
import { inviteGuestInRoom, roomInvites } from "./actions";

type Inv = Awaited<ReturnType<typeof roomInvites>>[number];
const LANG_NAMES: Record<string, string> = { en: "English", it: "Italiano", de: "Deutsch", fa: "فارسی" };

/** The company's "invite a supplier you know" (guest entry): a private link by email, its own invitations below. */
export function GuestInviteBox({ roomId, lang }: { roomId: string; lang: string }) {
  const c = guestCopy(lang);
  const [list, setList] = useState<Inv[]>([]);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [to, setTo] = useState(lang);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    roomInvites(roomId).then(setList).catch(() => {});
  }, [roomId]);
  const send = () =>
    start(async () => {
      setMsg(null);
      const r = await inviteGuestInRoom(roomId, { email, name, company, lang: to });
      if ("error" in r) setMsg({ ok: false, text: c.inviteErrors[r.error as string] ?? c.inviteErrors.failed });
      else { setList(r.invites); setEmail(""); setName(""); setCompany(""); setMsg({ ok: true, text: c.inviteSent }); }
    });
  return (
    <div className="card room-guests">
      <h4>✉️ {c.inviteTitle}</h4>
      {list.length > 0 && (
        <ul className="small room-guest-list">
          {list.map((i) => (
            <li key={i.id}><b>{i.name}</b>{i.company ? ` · ${i.company}` : ""} <span className={`badge ${i.status === "joined" ? "ok" : i.status === "declined" || i.status === "expired" ? "gray" : "info"}`}>{(c.inviteState[i.status] ?? i.status).replace("{letter}", i.letter ?? "")}</span></li>
          ))}
        </ul>
      )}
      {!open ? (
        <>
          <p className="small muted">{c.inviteLead}</p>
          <button className="btn sm" onClick={() => setOpen(true)}>{c.inviteTitle}</button>
        </>
      ) : (
        <form className="stack" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); send(); }}>
          <p className="small muted">{c.inviteLead}</p>
          <label className="field small">{c.inviteEmail}<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="field small">{c.inviteName}<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field small">{c.inviteCompany}<input value={company} onChange={(e) => setCompany(e.target.value)} /></label>
          <label className="field small">{c.inviteLang}<select value={to} onChange={(e) => setTo(e.target.value)}>{Object.entries(LANG_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <button className="btn primary sm" disabled={pending}>{c.inviteSend}</button>
        </form>
      )}
      {msg && <p className={`small ${msg.ok ? "muted" : "badge bad"}`}>{msg.text}</p>}
    </div>
  );
}
