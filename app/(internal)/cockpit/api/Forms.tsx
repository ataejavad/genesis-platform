"use client";

import { useActionState } from "react";
import { LOCALES } from "@/config/locales";
import { type Result, saveChatModel, sendAsksNow, setupInboundEmail, testAdminChat, testCompanySearch, testEmail, testPeopleSearch } from "./actions";

function TestButton({ label, run, input, langs }: { label: string; run: (prev: Result, form: FormData) => Promise<Result>; input?: { name: string; placeholder: string }; langs?: boolean }) {
  const [state, action, pending] = useActionState<Result, FormData>(run, null);
  return (
    <form action={action} className="row" style={{ gap: 6 }}>
      {input && <input name={input.name} placeholder={input.placeholder} className="ltr" style={{ maxWidth: 240 }} />}
      {langs && (
        <select name="lang" defaultValue="en" aria-label="Language">
          {Object.values(LOCALES).map((l) => <option key={l.lang} value={l.lang}>{l.label}</option>)}
        </select>
      )}
      <button className="btn sm" disabled={pending}>{pending ? "Working…" : label}</button>
      {state && <span className={`badge ${state.ok ? "ok" : "warn"}`} role="status" style={{ whiteSpace: "normal" }}>{state.message}</span>}
    </form>
  );
}

export function TestConnections() {
  return (
    <div className="card" style={{ marginBottom: 18 }}>
      <h3>Test a connection</h3>
      <p className="muted small">After adding keys and redeploying: one real message or search each (searches save nothing). The phone test also connects the approve/reject buttons; with only the bot token set, it shows your chat id after you write to the bot.</p>
      <div className="stack" style={{ gap: 8 }}>
        <TestButton label="Send sample email" run={testEmail} input={{ name: "to", placeholder: "to (empty = me)" }} langs />
        <TestButton label="Send test phone message (Telegram)" run={testAdminChat} />
        <TestButton label="Turn on replies by email (after the MX records)" run={setupInboundEmail} />
        <TestButton label="Find 5 companies (lead search, ~€0.02)" run={testCompanySearch} />
        <TestButton label="Find decision makers at a website" run={testPeopleSearch} input={{ name: "domain", placeholder: "company website, e.g. brembo.com" }} />
      </div>
    </div>
  );
}

export function SendAsksNow() {
  return <TestButton label="Send waiting approvals to my phone now" run={sendAsksNow} />;
}

export function ChatModelForm({ on, provider, model, providers }: { on: boolean; provider: string; model: string | null; providers: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState<Result, FormData>(saveChatModel, null);
  return (
    <form action={action} className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <label className="row small" style={{ gap: 4 }}><input type="checkbox" name="on" defaultChecked={on} /> AI on</label>
      <select name="provider" defaultValue={provider} aria-label="Provider">{providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
      <input name="model" defaultValue={model ?? ""} placeholder="model (empty = provider default)" className="ltr" style={{ maxWidth: 260 }} aria-label="Model" />
      <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
      {state && <span className={`badge ${state.ok ? "ok" : "warn"}`} role="status" style={{ whiteSpace: "normal" }}>{state.message}</span>}
    </form>
  );
}
