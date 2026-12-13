"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { StructureCopy } from "@/config/structure-copy";
import type { Focus, PersonaPreview } from "@/server/persona-preview";
import type { ForYouCopy } from "@/config/foryou-copy";
import { rememberIndustry } from "@/ui/site/Remember";
import { consentAll, sendSignals } from "@/ui/site/Visitor";
import { chatCopy } from "@/config/chat-copy";
import { NEEDS, PAIN_LABELS, classifyEntry, solutionsFor, type Lang } from "@/lib/site-chat-rules";
import { products } from "@/mock/site";
import { HeroChat } from "./HeroChat";
import { heroExperiment, track } from "./track";
import type { HeroVariant } from "./hero-variant";

type Trade = { industry: string; country: string; label: string };
type Props = {
  locale: string;
  q: StructureCopy["quick"];
  brand: string;
  trades: Trade[];
  /** preselected trade (industry site, or the visitor's saved industry) */
  initial?: { industry: string; country: string };
  /** industry site: the trade is fixed, no picker */
  fixed?: boolean;
  contact: { phone: string | null; whatsapp: string | null };
  /** a visitor we already know: their findings open directly (personalised hero) */
  known?: PersonaPreview | null;
  fy?: ForYouCopy["check"];
  /** home A/B test: "smart" = one box for a problem or a company (problem → chat in the hero), "check" = check only */
  variant?: HeroVariant;
};

const FOCUS: Focus[] = ["deadlines", "tenders", "leak"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** "Talk to a person": phone / WhatsApp when set, else the corner assistant opens. */
export function TalkButtons({ q, contact }: { q: StructureCopy["quick"]; contact: Props["contact"] }) {
  if (!contact.phone && !contact.whatsapp)
    return <button type="button" className="lp-btn ghost" onClick={() => window.dispatchEvent(new Event("lp:open-chat"))}>{q.talk}</button>;
  return (
    <>
      {contact.phone && <a className="lp-btn ghost" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{q.call} {contact.phone}</a>}
      {contact.whatsapp && <a className="lp-btn ghost" href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener noreferrer">{q.whatsapp}</a>}
    </>
  );
}

/**
 * The hero's 60-second check (research "Competitor site hooks", Javad 2026-12-10): one field, three questions as chips,
 * a first Persona with three money findings shown before any sign-up; the email only saves it and starts weekly alerts.
 */
export function QuickCheck({ locale, q, brand, trades, initial, fixed, contact, known, fy, variant = "check" }: Props) {
  // no default trade (Javad 2026-12-13): on the mother site the visitor picks; a hub or a known visitor preselects theirs
  const first = trades.find((t) => t.industry === initial?.industry && t.country === initial?.country) ?? (fixed || trades.length === 1 ? trades[0] : undefined);
  const [trade, setTrade] = useState(first ? `${first.industry}:${first.country}` : "");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<Focus>("deadlines");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<PersonaPreview | null>(known ?? null);
  const [remembered, setRemembered] = useState(!!known);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [saved, setSaved] = useState(false);
  const [industry, country] = trade.split(":");
  const consentText = q.consent.replace("{brand}", brand);
  const smart = variant === "smart";
  const h = chatCopy(locale).hero;
  const [chat, setChat] = useState<string | null>(null);
  // the chat only assumes a trade the visitor chose (or we know), never the first entry of the list
  const [picked, setPicked] = useState(!!initial || !!fixed);
  const lang = (["fa", "en", "de", "it"].includes(locale.slice(0, 2)) ? locale.slice(0, 2) : "en") as Lang;
  // three common problems we solve for this trade (the catalogue decides which)
  const pains = NEEDS.filter((n) => solutionsFor[n].some((s) => products.some((p) => p.slug === s && (!industry || p.industries.includes(industry))))).slice(0, 3);

  useEffect(() => {
    heroExperiment(variant);
    track("hero_shown", { variant, industry });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function talk(text: string) {
    track("hero_chat_start", { variant, industry, typed: text !== "" });
    setChat(text);
  }

  async function run(f: Focus = focus) {
    setFocus(f);
    if (!industry) return document.getElementById("qc-trade")?.focus();
    if (query.trim().length < 2) return document.getElementById("qc-query")?.focus();
    track("hero_check_run", { variant, industry, focus: f });
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/v1/persona-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, industry, country, locale, focus: f }) });
      if (!r.ok) throw new Error(String(r.status));
      const out = (await r.json()) as PersonaPreview;
      setRes(out);
      // the check is the visitor's own choice: their trade is kept; the company only with "accept all" or "remember me"
      rememberIndustry(industry);
      const company = { name: out.company.name.slice(0, 120), vat: out.company.vat, ...(/^([A-Za-z]{2})?[\d\s.-]{8,15}$/.test(query.trim()) ? { number: query.trim().slice(0, 20) } : {}) };
      void sendSignals({ company, industry, country, focus: f, locale });
      setRemembered(consentAll());
    } catch {
      setErr(q.error);
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!res) return;
    if (!consent) return setErr(q.consentNeeded);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/v1/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email, industry, country, locale, hook: "persona-preview", reminders: true, consent: true, consentText, website: "",
          answers: { company: res.company.name.slice(0, 200), vat: res.company.vat, focus: res.focus }, tags: [res.focus, "newsletter"],
        }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setSaved(true);
    } catch {
      setErr(q.error);
    } finally {
      setBusy(false);
    }
  }

  if (res) {
    const tradeName = trades.find((t) => t.industry === industry && t.country === country)?.label ?? res.trade;
    return (
      <div className="lp-qc-result" aria-live="polite">
        <div className="hd">
          <span className="seal" aria-hidden="true">L</span>
          <div>
            <h2>{fill(q.title, { company: res.company.name })}</h2>
            <p>{fill(q.sub, { trade: tradeName })}</p>
            {res.company.vat === "verified" && <p className="vat ok">✓ {q.vatOk}</p>}
            {res.company.vat === "not_found" && <p className="vat">{q.vatNo}</p>}
            {fy && (
              <p className="vat">
                {remembered ? <>✓ {fy.remembered}</> : (
                  <button type="button" className="linkish" onClick={async () => { await sendSignals({ company: { name: res.company.name.slice(0, 120), vat: res.company.vat }, industry, country, focus: res.focus, locale, remember: true }); setRemembered(true); }}>{fy.remember}</button>
                )}
                {" · "}<button type="button" className="linkish" onClick={() => { setRes(null); setSaved(false); }}>{fy.again}</button>
              </p>
            )}
          </div>
        </div>
        <ol className="finds">
          {res.findings.map((f) => (
            <li key={f.kind} className={f.kind === res.focus ? "hl" : ""}>
              <span className="k">{q.kinds[f.kind]}</span>
              {f.kind === "tenders" ? (
                <><b>{fill(q.tendersTitle, { trade: tradeName })}</b><span>{q.tendersText}</span></>
              ) : (
                <>
                  <b>{f.title}</b>
                  {f.date && <span className="when">{new Date(`${f.date}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })} · {fill(q.daysLeft, { n: f.daysLeft ?? 0 })}</span>}
                  {!f.date && f.kind === "deadlines" && <span className="when">{q.noDate}</span>}
                  <span>{f.text}</span>
                  {f.action && <span className="do"><b>{q.whatWeDo}:</b> {f.action}</span>}
                  {f.source && <a className="src" href={f.source.url} target="_blank" rel="noopener noreferrer">{q.source}: {f.source.name}</a>}
                </>
              )}
            </li>
          ))}
        </ol>
        {saved ? (
          <div className="save done">
            <b>✓ {q.saved}</b>
            <Link className="lp-btn or" href={`/${locale}/checkup?industry=${industry}&country=${country.toLowerCase()}&from=persona-preview`}>{q.next} →</Link>
          </div>
        ) : (
          <form className="save" onSubmit={save}>
            <b>{q.saveTitle}</b>
            <span className="sub">{q.saveSub}</span>
            <div className="row">
              <input type="email" required autoComplete="email" placeholder={q.email} aria-label={q.email} value={email} onChange={(e) => setEmail(e.target.value)} />
              <button className="lp-btn or" disabled={busy}>{q.save}</button>
            </div>
            <label className="consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{consentText}</span></label>
          </form>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <div className="foot">
          <button type="button" className="lp-link" onClick={() => { setRes(null); setSaved(false); setQuery(""); }}>← {q.again}</button>
          <span className="talk"><TalkButtons q={q} contact={contact} /></span>
        </div>
      </div>
    );
  }

  if (chat !== null)
    return (
      <HeroChat
        locale={locale}
        brand={brand}
        industry={picked ? industry ?? null : null}
        first={chat}
        onCheck={() => { setChat(null); setQuery(""); setTimeout(() => document.getElementById("qc-query")?.focus(), 0); }}
        onClose={() => { setChat(null); setQuery(""); }}
      />
    );

  return (
    <form className="lp-qc" onSubmit={(e) => { e.preventDefault(); if (smart && query.trim().length >= 2 && classifyEntry(query) === "problem") return talk(query.trim()); run(); }}>
      <div className="field">
        {!fixed && trades.length > 1 && (
          <select id="qc-trade" aria-label={q.trade} value={trade} onChange={(e) => { setTrade(e.target.value); setPicked(true); }}>
            {!trade && <option value="" disabled>{q.trade}</option>}
            {trades.map((t) => <option key={`${t.industry}:${t.country}`} value={`${t.industry}:${t.country}`}>{t.label}</option>)}
          </select>
        )}
        <input id="qc-query" autoComplete={smart ? "off" : "organization"} placeholder={smart ? h.placeholder : q.placeholder} aria-label={smart ? h.placeholder : q.placeholder} value={query} maxLength={smart ? 500 : 120} onChange={(e) => setQuery(e.target.value)} />
        <button className="lp-btn or" disabled={busy}>{busy ? q.loading : `${smart ? h.go : q.go} →`}</button>
      </div>
      {smart ? (
        <div className="chips" role="group" aria-label={h.chipsLabel}>
          {pains.map((n) => (
            <button key={n} type="button" className="chip" onClick={() => talk(PAIN_LABELS[lang][n])} disabled={busy}>{PAIN_LABELS[lang][n]}</button>
          ))}
        </div>
      ) : (
        <div className="chips" role="group" aria-label={q.go}>
          {FOCUS.map((f) => (
            <button key={f} type="button" className={`chip ${f === focus ? "on" : ""}`} aria-pressed={f === focus} onClick={() => run(f)} disabled={busy}>{q.chips[f]}</button>
          ))}
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="foot">
        <span className="note">{q.note}</span>
        <span className="talk"><TalkButtons q={q} contact={contact} /></span>
      </div>
    </form>
  );
}
