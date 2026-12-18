"use client";

import { useActionState } from "react";
import { DOC_KINDS, PLATFORM_KIND_LABEL, PROFILE_FIELDS } from "@/config/sharing-copy";
import { saveProvider } from "./actions";

export type ProviderRow = { id: string; name: string; kind: string; country: string | null; website: string | null; fields: string[]; docs: string[]; areas: string[]; note: string | null; status: string };

/** Add or edit a provider row: what it usually needs is pre-ticked when a company shares with it (never a person's data). */
export function PlatformForm({ row, areas }: { row?: ProviderRow; areas: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(saveProvider, null);
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      {row && <input type="hidden" name="id" value={row.id} />}
      <div className="grid g3">
        <label className="field">Name<input name="name" defaultValue={row?.name} required minLength={2} maxLength={80} /></label>
        <label className="field">Kind<select name="kind" defaultValue={row?.kind ?? "finance"}>{Object.entries(PLATFORM_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v.en}</option>)}</select></label>
        <label className="field">Country (2 letters, empty = international)<input name="country" defaultValue={row?.country ?? ""} maxLength={2} /></label>
      </div>
      <div className="grid g3">
        <label className="field">Website<input name="website" defaultValue={row?.website ?? ""} placeholder="https://…" /></label>
        <label className="field">Status<select name="status" defaultValue={row?.status ?? "listed"}><option value="listed">listed (every company can pick it)</option><option value="hidden">hidden</option></select></label>
        <label className="field">Note for the team<input name="note" defaultValue={row?.note ?? ""} maxLength={300} /></label>
      </div>
      <fieldset className="card" style={{ background: "var(--bg)" }}>
        <legend className="small"><b>Usually needs</b> (pre-ticked for the company; person data is never pre-ticked)</legend>
        <div className="row small" style={{ gap: 12, flexWrap: "wrap" }}>{PROFILE_FIELDS.filter((f) => !f.personal).map((f) => <label key={f.key} className="row" style={{ gap: 4 }}><input type="checkbox" name="fields" value={f.key} defaultChecked={row?.fields.includes(f.key)} />{f.label.en}</label>)}</div>
        <div className="row small" style={{ gap: 12, flexWrap: "wrap", marginTop: 6 }}>{DOC_KINDS.map((d) => <label key={d.key} className="row" style={{ gap: 4 }}><input type="checkbox" name="docs" value={d.key} defaultChecked={row?.docs.includes(d.key)} />📄 {d.label.en}</label>)}</div>
        <div className="row small" style={{ gap: 12, flexWrap: "wrap", marginTop: 6 }}>{areas.map((a) => <label key={a.id} className="row" style={{ gap: 4 }}><input type="checkbox" name="areas" value={a.id} defaultChecked={row?.areas.includes(a.id)} />🧠 {a.name}</label>)}</div>
      </fieldset>
      <div className="row"><button className="btn primary" disabled={pending}>{row ? "Save" : "Add provider"}</button>{state && <span className={`small ${state.ok ? "" : "danger"}`}>{state.text}</span>}</div>
    </form>
  );
}
