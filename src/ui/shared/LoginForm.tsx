"use client";

import { useEffect, useRef, useState } from "react";
import { doorMore } from "@/config/door-copy";
import type { PortalCopy } from "@/config/portal-copy";
import { authClient } from "@/lib/auth-client";
import { SocialSignIn } from "@/ui/door3d/SocialSignIn";
import { PasswordInput } from "@/ui/shared/PasswordInput";

function shake() {
  const el = document.querySelector(".door3d");
  el?.classList.remove("d3-err");
  void (el as HTMLElement | null)?.offsetWidth;
  el?.classList.add("d3-err");
}

/**
 * Client and partner sign-in, modelled on the big sign-ins (Google, Microsoft, Stripe, NVIDIA): another account first,
 * or the email, then the password on its own step with "Change" and "Forgot password?".
 */
export function LoginForm({ t, next, lang = "en", social = [], back = "/portal/login" }: {
  t: PortalCopy["login"]; next: string; lang?: string; social?: string[]; back?: string;
}) {
  const m = doorMore(lang);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [flag, setFlag] = useState<string | null>(null);
  const pw = useRef<HTMLDivElement>(null);
  useEffect(() => setFlag(new URLSearchParams(window.location.search).get("error")), []);
  useEffect(() => { if (step === 2) pw.current?.querySelector("input")?.focus(); }, [step]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (step === 1) {
      setEmail(String(form.get("email")).trim());
      setStep(2);
      return;
    }
    setBusy(true);
    const { error } = await authClient.signIn.email({ email, password: String(form.get("password")), rememberMe: form.get("remember") === "on" });
    setBusy(false);
    setError(Boolean(error));
    if (error) shake();
    else window.location.href = next;
  }
  return (
    <div className="d3-login">
      <SocialSignIn t={m} on={social} next={next} back={back} />
      <form onSubmit={onSubmit} className="card stack">
        {step === 1 ? (
          <label className="field">{t.email}<input name="email" type="email" required autoComplete="username" dir="ltr" defaultValue={email} autoFocus={!!email} /></label>
        ) : (
          <>
            <input type="hidden" name="email" value={email} autoComplete="username" />
            <div className="d3-who"><span dir="ltr">{email}</span><button type="button" onClick={() => { setStep(1); setError(false); }}>{m.change}</button></div>
            <div ref={pw}><label className="field">{t.password}<PasswordInput name="password" required autoComplete="current-password" showLabel={t.show} hideLabel={t.hide} /></label></div>
            <div className="d3-row">
              <label className="d3-check"><input type="checkbox" name="remember" defaultChecked />{m.remember}</label>
              <a className="d3-forgot" href="/login/forgot">{m.forgot}</a>
            </div>
          </>
        )}
        <button className="btn primary" disabled={busy}>{busy ? "…" : step === 1 ? m.next : t.go}</button>
        {error && <p role="alert" style={{ margin: 0 }}>{t.bad}</p>}
        {!error && flag === "social" && <p role="alert" style={{ margin: 0 }}>{m.noAccount}</p>}
        {!error && flag && flag !== "social" && <p role="alert" style={{ margin: 0 }}>{t.wrongDoor}</p>}
      </form>
    </div>
  );
}
