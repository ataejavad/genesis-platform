"use client";
import { useState } from "react";

/* "Follow your trade": the weekly trade email, with explicit consent (Italy art. 130 asks for it even B2B). Same lead
   API and consent text as the newsletter of the mother site, tagged with the industry and market of this page. */
export function FollowForm(props: { title: string; text: string; lang: string; siteLocale: string; industry: string; country: string; consent: string; consentNeeded: string; error: string; ok: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!agree) return setMsg(props.consentNeeded);
    const form = new FormData(e.currentTarget);
    setState("busy");
    const res = await fetch("/api/v1/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), industry: props.industry, country: props.country, locale: props.siteLocale, hook: "newsletter", tags: ["newsletter", "trade-page", `market:${props.lang}-${props.country.toLowerCase()}`], consent: true, consentText: props.consent, website: String(form.get("website") ?? "") }),
    }).catch(() => null);
    setState(res?.ok ? "done" : "error");
    setMsg(res?.ok ? "" : props.error);
  }
  return (
    <div className="follow">
      <div><b>{props.title}</b><span className="t">{props.text}</span></div>
      {state === "done" ? (
        <span className="ok" role="status">✓ {props.ok}</span>
      ) : (
        <form onSubmit={submit}>
          <div className="row">
            <input name="email" type="email" required aria-label="Email" placeholder="email" />
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr" />
            <button className="btn" type="submit" disabled={state === "busy"}>{props.title}</button>
          </div>
          <label><input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setMsg(""); }} /> {props.consent}</label>
          {msg && <span role="alert" style={{ color: "#fca5a5", fontSize: 13 }}>{msg}</span>}
        </form>
      )}
    </div>
  );
}
