"use client";
import { trustCopy } from "@/config/trust-copy";

import { useMemo, useState } from "react";
import type { MarketplaceCopy } from "@/config/marketplace-copy";

export type CardData = { id: string; name: string; country: string; flag: string; industry: string | null; industryName: string | null; region: string | null; offers: string[]; needs: string[]; website: string | null; own: boolean; trust?: { level: string } | null };

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

/** Schematic company cards: monogram, trade and country, what it offers, what it looks for, and a request button. */
export function MarketplaceCards({ c, cards, industries, brand, locale }: { c: MarketplaceCopy; cards: CardData[]; industries: { slug: string; name: string }[]; brand: string; locale: string }) {
  const [industry, setIndustry] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cards.filter((x) => (!industry || x.industry === industry) && (!s || [x.name, x.industryName ?? "", x.region ?? "", ...x.offers, ...x.needs].join(" ").toLowerCase().includes(s)));
  }, [cards, industry, q]);
  const examples = industry || q ? [] : c.examples;
  return (
    <>
      <div className="lp-mk-filters">
        <div className="chips" role="group" aria-label={c.all}>
          <button type="button" className={`chip ${!industry ? "on" : ""}`} aria-pressed={!industry} onClick={() => setIndustry(null)}>{c.all}</button>
          {industries.map((i) => <button key={i.slug} type="button" className={`chip ${industry === i.slug ? "on" : ""}`} aria-pressed={industry === i.slug} onClick={() => setIndustry(i.slug)}>{i.name}</button>)}
        </div>
        <input type="search" className="lp-mk-search" placeholder={c.search} aria-label={c.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="lp-mk-grid">
        {shown.map((x) => (
          <article key={x.id} id={x.id} className="lp-mk-card">
            <header>
              <span className="mono" aria-hidden="true">{initials(x.name)}</span>
              <div className="who"><h3>{x.name}</h3><p>{x.flag} {[x.region, x.country].filter(Boolean).join(", ")}</p></div>
            </header>
            <div className="tags">{x.industryName && <span className="tag">{x.industryName}</span>}{x.own && <span className="tag or">{c.card.own}</span>}{x.trust && <span className="tag ok" title={trustCopy(locale).publicChecks.replace("{list}", "")}>✓ {x.trust.level === "verified" ? trustCopy(locale).publicBadge : trustCopy(locale).publicBasic}</span>}<span className="tag ai">⇄ {c.card.ai}</span></div>
            <div className="cols">
              <div><b>{c.card.offers}</b><ul>{x.offers.map((o) => <li key={o}>{o}</li>)}</ul></div>
              {x.needs.length > 0 && <div><b>{c.card.needs}</b><ul>{x.needs.map((o) => <li key={o}>{o}</li>)}</ul></div>}
            </div>
            {open === x.id ? (
              <RequestForm c={c} card={x} brand={brand} locale={locale} onClose={() => setOpen(null)} />
            ) : (
              <footer>
                <a className="lp-btn or sm" href={`/${locale}/persona/marketplace/${x.id}`}>🤖 {c.card.persona} →</a>
                <button type="button" className="lp-link" onClick={() => setOpen(x.id)}>{c.card.request}</button>
                {x.website && <a className="lp-link" href={x.website} target="_blank" rel="noopener noreferrer">{c.card.website} ↗</a>}
              </footer>
            )}
          </article>
        ))}
        {examples.map((x) => (
          <article key={x.name} className="lp-mk-card example" aria-label={`${c.exampleBadge}: ${x.name}`}>
            <span className="ex">{c.exampleBadge}</span>
            <header>
              <span className="mono" aria-hidden="true">{initials(x.name)}</span>
              <div className="who"><h3>{x.name}</h3><p>{x.region}</p></div>
            </header>
            <div className="tags"><span className="tag">{x.industry}</span><span className="tag ai">⇄ {c.card.ai}</span></div>
            <div className="cols">
              <div><b>{c.card.offers}</b><ul>{x.offers.map((o) => <li key={o}>{o}</li>)}</ul></div>
              <div><b>{c.card.needs}</b><ul>{x.needs.map((o) => <li key={o}>{o}</li>)}</ul></div>
            </div>
          </article>
        ))}
      </div>
      {!shown.length && !examples.length && <p className="muted">{c.empty}</p>}
      {examples.length > 0 && <p className="lp-mk-note">{c.exampleNote}</p>}
    </>
  );
}

export function RequestForm({ c, card, brand, locale, onClose }: { c: MarketplaceCopy; card: CardData; brand: string; locale: string; onClose: () => void }) {
  const [need, setNeed] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "consent">("idle");
  const consentText = c.request.consent.replace("{brand}", brand).replace("{company}", card.name);
  if (state === "sent") return <p className="lp-net-sent light" role="status">✓ {c.request.sent}</p>;
  return (
    <form
      className="lp-mk-req"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!consent) return setState("consent");
        setState("sending");
        const res = await post("/api/v1/marketplace/requests", { persona: card.id, need, company: company || undefined, email, locale, consent: true, consentText, website: (new FormData(e.currentTarget).get("website") as string) || undefined });
        setState(res?.ok ? "sent" : "error");
      }}
    >
      <label>{c.request.need}<textarea required minLength={10} maxLength={1000} rows={3} placeholder={c.request.needHint} value={need} onChange={(e) => setNeed(e.target.value)} /></label>
      <div className="row2">
        <input placeholder={c.request.company} aria-label={c.request.company} value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} />
        <input type="email" required placeholder={c.request.email} aria-label={c.request.email} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <label className="consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{consentText}</span></label>
      {state === "consent" && <p className="err" role="alert">{c.request.consentNeeded}</p>}
      {state === "error" && <p className="err" role="alert">{c.request.error}</p>}
      <div className="acts"><button className="lp-btn or sm" disabled={state === "sending"}>{c.request.send}</button><button type="button" className="lp-link" onClick={onClose}>{c.request.cancel}</button></div>
    </form>
  );
}

/** "List your company" as a short conversation: one question at a time, chips where there is a list (no long form). */
export function ListCompany({ c, brand, locale, countries, industries, country0, industry0 }: { c: MarketplaceCopy; brand: string; locale: string; countries: { code: string; label: string }[]; industries: { slug: string; name: string }[]; country0: string; industry0: string | null }) {
  const l = c.list;
  const [step, setStep] = useState(-1);
  const [a, setA] = useState({ name: "", country: country0, industry: industry0 as string | null, offers: "", needs: "", email: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter((x) => x.length >= 3).slice(0, 5);
  const STEPS = ["name", "country", "industry", "offers", "needs", "email"] as const;
  const key = STEPS[step];
  const valid = key === "name" ? a.name.trim().length >= 2 : key === "offers" ? lines(a.offers).length > 0 : key === "email" ? /.+@.+\..+/.test(a.email) && consent : true;
  if (state === "sent") return <p className="lp-net-sent" role="status">✓ {l.sent}</p>;
  if (step < 0) return <button type="button" className="lp-btn or" onClick={() => setStep(0)}>{l.start} →</button>;
  const next = async () => {
    if (step < STEPS.length - 1) return setStep(step + 1);
    setState("sending");
    const res = await post("/api/v1/marketplace/listings", { name: a.name, country: a.country, industry: a.industry, offers: lines(a.offers), needs: lines(a.needs), email: a.email, locale, consent: true, consentText: l.consent.replace("{brand}", brand) });
    setState(res?.ok ? "sent" : "error");
  };
  return (
    <form className="lp-qc lp-mk-list" onSubmit={(e) => { e.preventDefault(); if (valid) next(); }}>
      <p className="lp-mk-step">{step + 1} / {STEPS.length}</p>
      <label className="q" htmlFor={`mk-${key}`}>{l.steps[key]}</label>
      {key === "name" && <div className="field"><input id="mk-name" autoFocus autoComplete="organization" maxLength={120} value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} /></div>}
      {key === "country" && <div className="chips" id="mk-country">{countries.map((x) => <button key={x.code} type="button" className={`chip ${a.country === x.code ? "on" : ""}`} aria-pressed={a.country === x.code} onClick={() => setA({ ...a, country: x.code })}>{x.label}</button>)}</div>}
      {key === "industry" && (
        <div className="chips" id="mk-industry">
          {industries.map((x) => <button key={x.slug} type="button" className={`chip ${a.industry === x.slug ? "on" : ""}`} aria-pressed={a.industry === x.slug} onClick={() => setA({ ...a, industry: x.slug })}>{x.name}</button>)}
          <button type="button" className={`chip ${!a.industry ? "on" : ""}`} aria-pressed={!a.industry} onClick={() => setA({ ...a, industry: null })}>{l.steps.industryNone}</button>
        </div>
      )}
      {key === "offers" && <textarea id="mk-offers" autoFocus rows={4} placeholder={l.steps.offersHint} value={a.offers} onChange={(e) => setA({ ...a, offers: e.target.value })} />}
      {key === "needs" && <textarea id="mk-needs" autoFocus rows={3} placeholder={l.steps.needsHint} value={a.needs} onChange={(e) => setA({ ...a, needs: e.target.value })} />}
      {key === "email" && (
        <>
          <div className="field"><input id="mk-email" type="email" autoFocus autoComplete="email" value={a.email} onChange={(e) => setA({ ...a, email: e.target.value })} /></div>
          <label className="lp-net-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{l.consent.replace("{brand}", brand)}</span></label>
        </>
      )}
      {state === "error" && <p className="err" role="alert">{l.error}</p>}
      <div className="acts">
        {step > 0 && <button type="button" className="lp-btn ghost sm" onClick={() => setStep(step - 1)}>← {l.back}</button>}
        {key === "needs" && !a.needs.trim() && <button type="button" className="lp-btn ghost sm" onClick={() => setStep(step + 1)}>{l.skip}</button>}
        <button className="lp-btn or sm" disabled={!valid || state === "sending"}>{key === "email" ? l.send : `${l.next} →`}</button>
      </div>
    </form>
  );
}
