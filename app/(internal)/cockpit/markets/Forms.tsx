"use client";

import { useActionState } from "react";
import { industryAction, type Result, runFactory, siteAction, siteOp, type StartResult, startIndustryAction, tradeLive, undoStartAction } from "./actions";

function Status({ state }: { state: Result }) {
  return state ? <span className={`badge ${state.ok ? "ok" : "warn"}`} role="status" style={{ whiteSpace: "normal" }}>{state.message}</span> : null;
}

const LANGS = [["en", "English"], ["it", "Italiano"], ["de", "Deutsch"], ["fa", "فارسی"]] as const;
const LOCALES = [["en-gb", "EN"], ["it-it", "IT"], ["de-de", "DE"], ["fa-ir", "FA"]] as const;

export type IndustryForm = { slug: string; icon: string; nace: string[]; apqc: string[]; name: Record<string, string>; keywords: string; status: string; sort: number };

/** Add or edit one industry: a row, never code (Javad 2026-12-11). */
export function IndustryEditor({ apqc, value }: { apqc: { code: string; name: string }[]; value?: IndustryForm }) {
  const [state, action, pending] = useActionState<Result, FormData>(industryAction, null);
  const v = value;
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      <div className="grid g4" style={{ gap: 10 }}>
        <label className="field">Slug (URL)<input name="slug" required defaultValue={v?.slug} readOnly={Boolean(v)} placeholder="e.g. dental" pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
        <label className="field">Icon<input name="icon" defaultValue={v?.icon ?? "🏭"} maxLength={8} /></label>
        <label className="field">Status<select name="status" defaultValue={v?.status ?? "planned"}><option value="idea">idea (Explore only)</option><option value="planned">planned (coming)</option><option value="live">live (in menus)</option><option value="paused">paused</option></select></label>
        <label className="field">Order<input name="sort" type="number" defaultValue={v?.sort ?? 100} /></label>
      </div>
      <div className="grid g4" style={{ gap: 10 }}>
        {LANGS.map(([l, n]) => <label key={l} className="field">Name · {n}<input name={`name_${l}`} required={l === "en"} defaultValue={v?.name[l]} dir={l === "fa" ? "rtl" : undefined} /></label>)}
      </div>
      <label className="field">NACE Rev. 2.1 codes with section letter (comma)<input name="nace" required defaultValue={v?.nace.join(", ")} placeholder="F43.21, F43.22" className="ltr" /></label>
      <label className="field">Chat words (one pattern, all languages, | between words)<input name="keywords" defaultValue={v?.keywords} placeholder="dent|zahn|dentist|odontoiatr|دندان" className="ltr" /></label>
      <div className="row small" style={{ flexWrap: "wrap", gap: 10 }}>
        <b>APQC processes:</b>
        {apqc.map((a) => <label key={a.code} className="row" style={{ gap: 4 }}><input type="checkbox" name="apqc" value={a.code} defaultChecked={v?.apqc.includes(a.code)} style={{ width: "auto" }} />{a.code} {a.name}</label>)}
      </div>
      <div className="row"><button className="btn primary" disabled={pending}>{v ? "Save industry" : "Add industry"}</button><Status state={state} /></div>
    </form>
  );
}

/** Add one industry × country site: the same template, filled by the hub factory. */
export function SiteEditor({ industries }: { industries: { slug: string; name: string }[] }) {
  const [state, action, pending] = useActionState<Result, FormData>(siteAction, null);
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      <div className="grid g4" style={{ gap: 10 }}>
        <label className="field">Industry<select name="industry" required>{industries.map((i) => <option key={i.slug} value={i.slug}>{i.name}</option>)}</select></label>
        <label className="field">Country (ISO 2)<input name="country" required maxLength={2} placeholder="DE" className="ltr" style={{ textTransform: "uppercase" }} /></label>
        <label className="field">Research every (days)<input name="every" type="number" min={1} max={365} defaultValue={30} /></label>
        <label className="field">Status<select name="status" defaultValue="planned"><option value="planned">planned (factory starts it)</option><option value="paused">paused</option></select></label>
      </div>
      <div className="grid g4" style={{ gap: 10 }}>
        {LANGS.map(([l, n]) => <label key={l} className="field">Trade chip · {n}<input name={`label_${l}`} required={l === "en"} placeholder={l === "en" ? "Dentists" : ""} dir={l === "fa" ? "rtl" : undefined} /></label>)}
      </div>
      <div className="grid g4" style={{ gap: 10 }}>
        {LANGS.map(([l, n]) => <label key={l} className="field">Headline · {n}<input name={`headline_${l}`} required={l === "en"} placeholder={l === "en" ? "Every patient answered, every recall on time." : ""} dir={l === "fa" ? "rtl" : undefined} /></label>)}
      </div>
      <div className="row small" style={{ gap: 10 }}>
        <b>Languages:</b>
        {LOCALES.map(([l, n]) => <label key={l} className="row" style={{ gap: 4 }}><input type="checkbox" name="locales" value={l} defaultChecked style={{ width: "auto" }} />{n}</label>)}
        <span className="muted">Missing languages are translated by the factory (English is the source).</span>
      </div>
      <div className="row"><button className="btn primary" disabled={pending}>Add site</button><Status state={state} /></div>
    </form>
  );
}

export function SiteOps({ industry, country, status }: { industry: string; country: string; status: string }) {
  const [state, action, pending] = useActionState<Result, FormData>(siteOp, null);
  return (
    <form action={action} className="row" style={{ gap: 6 }}>
      <input type="hidden" name="industry" value={industry} /><input type="hidden" name="country" value={country} />
      {status !== "paused" && <button className="btn sm" name="op" value="research" disabled={pending}>Research now</button>}
      {status !== "paused" ? <button className="btn sm" name="op" value="pause" disabled={pending}>Pause</button> : <button className="btn sm ok" name="op" value="resume" disabled={pending}>Resume</button>}
      <Status state={state} />
    </form>
  );
}

export function RunFactory() {
  const [state, action, pending] = useActionState<Result, FormData>(runFactory, null);
  return <form action={action} className="row" style={{ gap: 6 }}><button className="btn primary" disabled={pending}>{pending ? "Running…" : "▶ Run hub factory now"}</button><Status state={state} /></form>;
}

export function TradeLive({ on }: { on: boolean }) {
  const [state, action, pending] = useActionState<Result, FormData>(tradeLive, null);
  return (
    <form action={action} className="row" style={{ gap: 6 }}>
      <input type="hidden" name="on" value={on ? "0" : "1"} />
      <button className={`btn ${on ? "" : "primary"}`} disabled={pending}>{on ? "Back to preview" : "Go live"}</button>
      <Status state={state} />
    </form>
  );
}

/** One sentence in any language starts an industry × country; the result says what was understood, with Undo. */
export function StartIndustry() {
  const [state, action, pending] = useActionState<StartResult, FormData>(startIndustryAction, null);
  const [undone, undoAction, undoing] = useActionState<Result, FormData>(undoStartAction, null);
  return (
    <div>
      <form action={action} className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <input name="sentence" required minLength={3} placeholder="e.g. bakeries, Italy · نانوایی، ایتالیا · panifici in Italia" style={{ flex: "1 1 320px" }} />
        <button className="btn primary" disabled={pending}>{pending ? "Starting… (research can take a minute)" : "Start"}</button>
      </form>
      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        <Status state={state} />
        {state?.ok && state.undo && !undone?.ok && (
          <form action={undoAction}>
            <input type="hidden" name="industry" value={state.undo.industry} />
            <input type="hidden" name="country" value={state.undo.country} />
            <button className="btn" disabled={undoing}>Undo</button>
          </form>
        )}
        <Status state={undone} />
      </div>
    </div>
  );
}
