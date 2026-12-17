"use client";

import { useActionState, useState } from "react";
import { saveApp } from "./actions";

type Opt = { id: string; label: string };
export type Targets = { customers: { id: string; name: string }[]; partners: { id: string; name: string }[]; subscriptions: Opt[]; projects: Opt[] };
export type AppRow = { id: string; audience: string; orgId: string | null; partnerId: string | null; name: string; summary: string; icon: string; kind: string; open: string; url: string; access: string; vendor: string | null; adminUrl: string | null; subscriptionId: string | null; projectId: string | null };

const KINDS = { dashboard: "Dashboard", form: "Form", software: "Software", white_label: "White-label app", automation: "Automation" };

/** Add or edit an app. Everything under "behind it" is internal: the customer never sees vendor, address or supplier. */
export function AppForm({ targets, access, app }: { targets: Targets; access: { id: string; label: string; ready: boolean }[]; app?: AppRow }) {
  const [state, action, pending] = useActionState(saveApp, null);
  const [audience, setAudience] = useState(app?.audience ?? "customer");
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      {app && <input type="hidden" name="id" value={app.id} />}
      <div className="grid g3">
        <label className="field">For
          <select name="audience" value={audience} onChange={(e) => setAudience(e.target.value)}>
            <option value="customer">A customer (My apps)</option>
            <option value="partner">A supplier (a tool to work with us)</option>
          </select>
        </label>
        {audience === "customer" ? (
          <label className="field">Customer
            <select name="orgId" defaultValue={app?.orgId ?? ""} required><option value="">Pick…</option>{targets.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
        ) : <input type="hidden" name="orgId" value="" />}
        <label className="field">{audience === "customer" ? "Supplier who builds / runs it (optional)" : "Supplier"}
          <select name="partnerId" defaultValue={app?.partnerId ?? ""} required={audience === "partner"}><option value="">{audience === "customer" ? "None / us" : "Pick…"}</option>{targets.partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </label>
      </div>
      <div className="grid g3">
        <label className="field">Icon<input name="icon" defaultValue={app?.icon ?? "📊"} maxLength={8} /></label>
        <label className="field">Name (in the customer's language)<input name="name" defaultValue={app?.name} required minLength={2} maxLength={80} placeholder="Cruscotto finanziario" /></label>
        <label className="field">Kind<select name="kind" defaultValue={app?.kind ?? "dashboard"}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label className="field">The result it gives (one sentence, their language, no tool names)<input name="summary" defaultValue={app?.summary} maxLength={300} placeholder="Incassi, scadenze e margini del mese in una pagina, aggiornati ogni notte" /></label>
      <fieldset className="card stack" style={{ gap: 10, background: "var(--bg)" }}>
        <legend className="small"><b>Behind it</b> (internal, never shown to the customer)</legend>
        <label className="field">Where it lives (https://… or one of our paths /…)<input name="url" defaultValue={app?.url} required placeholder="https://finance-acme.vendor.app/dashboard" /></label>
        <div className="grid g3">
          <label className="field">Opens<select name="open" defaultValue={app?.open ?? "frame"}><option value="frame">Inside our portal (frame)</option><option value="tab">New tab (app refuses frames)</option></select></label>
          <label className="field">Sign-in<select name="access" defaultValue={app?.access ?? "link"}>{access.map((a) => <option key={a.id} value={a.id}>{a.id === "signed" ? "Signed token (single sign-on)" : "Plain link"}{a.ready ? "" : " (set APP_SSO_SECRET first)"}</option>)}</select></label>
          <label className="field">Vendor (for swapping)<input name="vendor" defaultValue={app?.vendor ?? ""} maxLength={80} placeholder="Retool, Softr, the supplier's server…" /></label>
        </div>
        <div className="grid g3">
          <label className="field">Supplier's admin link (only they see it)<input name="adminUrl" defaultValue={app?.adminUrl ?? ""} placeholder="https://…" /></label>
          {audience === "customer" ? (
            <>
              <label className="field">Paid through (monthly service)<select name="subscriptionId" defaultValue={app?.subscriptionId ?? ""}><option value="">—</option>{targets.subscriptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
              <label className="field">Project<select name="projectId" defaultValue={app?.projectId ?? ""}><option value="">—</option>{targets.projects.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
            </>
          ) : (<><input type="hidden" name="subscriptionId" value="" /><input type="hidden" name="projectId" value="" /></>)}
        </div>
      </fieldset>
      <div className="row"><button className="btn primary" disabled={pending}>{app ? "Save" : "Add app"}</button>{state && <span className={`small ${state.ok ? "" : "danger"}`}>{state.text}</span>}</div>
    </form>
  );
}
