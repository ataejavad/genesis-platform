"use client";

import { useEffect, useState } from "react";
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
 * Client and partner sign-in, modelled on the big sign-ins (Google, Microsoft, Stripe, NVIDIA, PatternFly):
 * Email and password together on one screen (password managers fill both; Smashing Magazine 2024 on the 2-page pattern),
 * then "or continue with" the other accounts below the main button (Javad 2026-12-31 19:55).
 */
export function LoginForm({ t, next, lang = "en", social = [], back = "/portal/login", create }: {
  t: PortalCopy["login"]; next: string; lang?: string; social?: string[]; back?: string;
  /** a second button of the same size under Sign in, for people without an account (Javad 2027-01-01) */
  create?: { href: string; label: string };
}) {
  const m = doorMore(lang);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flag, setFlag] = useState<string | null>(null);
  useEffect(() => setFlag(new URLSearchParams(window.location.search).get("error")), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await authClient.signIn.email({ email: String(form.get("email")).trim(), password: String(form.get("password")), rememberMe: form.get("remember") === "on" });
    setBusy(false);
    setError(Boolean(error));
    if (error) shake();
    else window.location.href = next;
  }
  return (
    <div className="d3-login">
      <form onSubmit={onSubmit} className="card stack">
        <label className="field">{t.email}<input name="email" type="email" required autoComplete="username" dir="ltr" inputMode="email" /></label>
        <label className="field">
          <span className="d3-label-row">{t.password}<a className="d3-forgot" href="/login/forgot">{m.forgot}</a></span>
          <PasswordInput name="password" required autoComplete="current-password" showLabel={t.show} hideLabel={t.hide} />
        </label>
        <label className="d3-check"><input type="checkbox" name="remember" defaultChecked />{m.remember}</label>
        {error && <p role="alert" style={{ margin: 0 }}>{t.bad}</p>}
        {!error && flag === "social" && <p role="alert" style={{ margin: 0 }}>{m.noAccount}</p>}
        {!error && flag && flag !== "social" && <p role="alert" style={{ margin: 0 }}>{t.wrongDoor}</p>}
        <button className="btn primary" disabled={busy} aria-busy={busy}>{busy ? <span className="d3-spin" aria-hidden="true" /> : null}{t.go}</button>
        {create && <a className="btn d3-create" href={create.href}>{create.label}</a>}
      </form>
      <SocialSignIn t={m} on={social} next={next} back={back} />
    </div>
  );
}
