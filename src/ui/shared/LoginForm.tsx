"use client";

import { useEffect, useState } from "react";
import type { PortalCopy } from "@/config/portal-copy";
import { authClient } from "@/lib/auth-client";
import { doorProgress, doorState } from "@/ui/door3d/Stack3D";
import { PasswordInput } from "@/ui/shared/PasswordInput";

/** How far a sign-in form is filled, for the 3D stack beside it: one level per field, the rest when the door opens. */
export function reportFill(form: HTMLFormElement | null) {
  if (!form) return;
  const fields = [...form.querySelectorAll<HTMLInputElement>("input[name]")];
  const filled = fields.filter((f) => f.value.trim() && (f.type !== "email" || f.validity.valid)).length;
  doorProgress((1 + filled * 2) / 6);
}

export function LoginForm({ t, next }: { t: PortalCopy["login"]; next: string }) {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  // sent here because the signed-in account belongs to another door (e.g. a customer opening /partner)
  const [wrongDoor, setWrongDoor] = useState(false);
  useEffect(() => setWrongDoor(new URLSearchParams(window.location.search).has("error")), []);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    doorState("busy");
    const form = new FormData(e.currentTarget);
    const { error } = await authClient.signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    setBusy(false);
    setError(Boolean(error));
    doorState(error ? "error" : "ok");
    if (!error) window.location.href = next;
  }
  return (
    <form onSubmit={onSubmit} onInput={(e) => reportFill(e.currentTarget)} className="card stack">
      <label className="field">{t.email}<input name="email" type="email" required autoComplete="email" dir="ltr" /></label>
      <label className="field">{t.password}<PasswordInput name="password" required autoComplete="current-password" showLabel={t.show} hideLabel={t.hide} /></label>
      <button className="btn primary" disabled={busy}>{busy ? "…" : t.go}</button>
      {error && <p role="alert" style={{ color: "var(--bad)", margin: 0 }}>{t.bad}</p>}
      {!error && wrongDoor && <p role="alert" style={{ color: "var(--warn, var(--bad))", margin: 0 }}>{t.wrongDoor}</p>}
    </form>
  );
}
