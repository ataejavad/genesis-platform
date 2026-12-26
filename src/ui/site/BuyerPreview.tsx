"use client";

import { useState } from "react";
import type { HeroCopy } from "@/config/hero-copy";
import type { PreviewResult } from "@/server/buyer-preview";
import { TalkButtons } from "./QuickCheck";
import { track } from "./track";
import type { StructureCopy } from "@/config/structure-copy";

type Props = { locale: string; h: HeroCopy; q: StructureCopy["quick"]; brand: string; contact: { phone: string | null; whatsapp: string | null }; where?: string };
const countryName = (locale: string, cc: string) => {
  try {
    return new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" }).of(cc) ?? cc;
  } catch {
    return cc;
  }
};
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/**
 * Home hero (Javad 2026-12-26, "Customer-finding hero"): one question at a time. Website → who buys from you → where
 * → a few real companies with the reason and source → email with consent for the list and a booking link.
 */
export function BuyerPreview({ locale, h, q, brand, contact, where: whereDefault = "" }: Props) {
  const c = h.box;
  const [step, setStep] = useState<"site" | "who" | "result">("site");
  const [site, setSite] = useState("");
  const [who, setWho] = useState("");
  const [where, setWhere] = useState(whereDefault);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<PreviewResult | null>(null);
  const [email, setEmail] = useState("");
  const [ok, setOk] = useState(false);
  const [saved, setSaved] = useState<{ bookUrl: string } | null>(null);

  const siteOk = /^[^\s@]+\.[a-z]{2,}(\/.*)?$/i.test(site.trim().replace(/^https?:\/\//i, ""));

  async function find() {
    setBusy(true);
    setErr(null);
    track("hero_buyers_search", { step: "find" });
    try {
      const r = await fetch("/api/v1/buyer-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ locale, site, who, where }) });
      const j = await r.json();
      if (!r.ok) {
        setErr(j?.error?.code === "bad_where" ? c.badWhere : j?.error?.code === "bad_site" ? c.badSite : c.error);
        if (j?.error?.code === "bad_site") setStep("site");
        return;
      }
      setRes(j as PreviewResult);
      setStep("result");
      track("hero_buyers_result", { status: j.status, n: j.buyers?.length ?? 0 });
    } catch {
      setErr(c.error);
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!res || !ok) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/v1/buyer-preview/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ locale, email, consent: true, consentText: fill(c.consent, { brand }), who, preview: res }) });
      const j = await r.json();
      if (!r.ok) return setErr(c.error);
      setSaved({ bookUrl: j.bookUrl });
      track("hero_buyers_saved", { n: res.buyers.length });
    } catch {
      setErr(c.error);
    } finally {
      setBusy(false);
    }
  }

  if (step === "result" && res) {
    return (
      <div className="lp-qc-result lp-bp" aria-live="polite">
        <div className="hd">
          <span className="seal" aria-hidden="true">{res.buyers.length || "?"}</span>
          <div>
            <h2>{res.buyers.length ? fill(c.found, { n: res.buyers.length, site: res.site }) : res.site}</h2>
            <p>{res.status === "busy" ? c.busy : res.status === "none" ? c.none : `${who} · ${[res.region, countryName(locale, res.country)].filter(Boolean).join(", ")}`}</p>
          </div>
        </div>
        {res.buyers.length > 0 && (
          <ol className="finds">
            {res.buyers.map((b, i) => (
              <li key={`${b.name}-${i}`} className={i === 0 ? "hl" : ""}>
                <span className="when">{b.name}{b.city ? ` · ${b.city}` : ""}</span>
                {b.category && <span className="k">{b.category}</span>}
                <span className="do">{c.reason}: {b.reason}</span>
                <span className="src">
                  {b.website && <a href={b.website} target="_blank" rel="noopener noreferrer nofollow">{c.website}</a>}
                  {b.website && b.link && " · "}
                  {b.link && <a href={b.link} target="_blank" rel="noopener noreferrer nofollow">{c.source}</a>}
                </span>
              </li>
            ))}
          </ol>
        )}
        {saved ? (
          <div className="save done">
            <b>{c.saved}</b>
            <a className="lp-btn or" href={saved.bookUrl}>{c.book} →</a>
          </div>
        ) : (
          <form className="save" onSubmit={save}>
            <b>{c.saveTitle}</b>
            <span className="sub">{c.saveSub}</span>
            <div className="row">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={c.email} aria-label={c.email} autoComplete="email" />
              <button className="lp-btn or" type="submit" disabled={busy || !ok}>{c.save}</button>
            </div>
            <label className="consent"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> <span>{fill(c.consent, { brand })}</span></label>
          </form>
        )}
        {err && <p className="err">{err}</p>}
        <div className="foot">
          <button type="button" className="lp-link" onClick={() => { setStep("site"); setRes(null); setSaved(null); }}>← {c.back}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="lp-qc lp-bp">
      {step === "site" ? (
        <form className="field" onSubmit={(e) => { e.preventDefault(); if (siteOk) { setErr(null); setStep("who"); track("hero_buyers_search", { step: "site" }); } else setErr(c.badSite); }}>
          <input value={site} onChange={(e) => setSite(e.target.value)} placeholder={c.site} aria-label={c.site} inputMode="url" autoComplete="url" />
          <button className="lp-btn or" type="submit">{c.go}</button>
        </form>
      ) : (
        <form className="lp-bp-q" onSubmit={(e) => { e.preventDefault(); if (who.trim().length >= 2 && where.trim().length >= 2) find(); }}>
          <label><span>{c.whoQ}</span><input autoFocus value={who} onChange={(e) => setWho(e.target.value)} placeholder={c.whoHint} required minLength={2} maxLength={120} /></label>
          <label><span>{c.whereQ}</span><input value={where} onChange={(e) => setWhere(e.target.value)} placeholder={c.whereHint} required minLength={2} maxLength={120} /></label>
          <div className="row">
            <button type="button" className="lp-link" onClick={() => setStep("site")}>← {c.back}</button>
            <button className="lp-btn or" type="submit" disabled={busy}>{busy ? c.loading : c.find}</button>
          </div>
        </form>
      )}
      {err && <p className="err">{err}</p>}
      <div className="foot">
        <span className="note">{c.marks.map((m) => `✓ ${m}`).join("   ")}</span>
      </div>
      <div className="lp-bp-person">
        <span>{h.person}</span>
        <TalkButtons q={{ ...q, talk: h.personCta }} contact={contact} />
      </div>
    </div>
  );
}

/** The example monthly report beside the hero, in the two steps of customer finding. */
export function HeroReport({ h }: { h: HeroCopy }) {
  const r = h.report;
  return (
    <div className="lp-bp-report" aria-label={r.title}>
      <div className="top"><b>{r.title}</b><span className="tag">{r.tag}</span></div>
      <div className="step">
        <div className="k">{r.step1}</div>
        <div className="kpis">{r.kpis.map((k) => <div key={k.l} className="kpi"><b>{k.v}</b><span>{k.l}</span></div>)}</div>
      </div>
      <div className="step">
        <div className="k">{r.step2}</div>
        {r.meetings.map((m) => <div key={m.when} className="meet"><i>{m.when}</i><span>{m.who}</span></div>)}
      </div>
      <p className="fine">{r.note}</p>
    </div>
  );
}

/** Three steps right under the hero. */
export function HeroSteps({ h }: { h: HeroCopy }) {
  return (
    <section className="lp-sec paper lp-bp-steps" id="customer-finding">
      <div className="lp-wrap">
        <h2 className="big">{h.stepsTitle}</h2>
        <div className="grid">
          {h.steps.map((s) => (
            <div key={s.n} className="card"><span className="n">{s.n}</span><h3>{s.t}</h3><p>{s.d}</p></div>
          ))}
        </div>
      </div>
    </section>
  );
}
