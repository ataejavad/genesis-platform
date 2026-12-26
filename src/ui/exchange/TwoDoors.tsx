"use client";

import { useEffect, useRef, useState } from "react";
import { exchangeCopy } from "@/config/exchange-copy";
import { marketCopy } from "@/config/market-copy";
import { wantsOfferDoor } from "@/lib/exchange-rules";
import "./exchange.css";

type Door = "need" | "offer";
type Turn = {
  area: string;
  areaName: string;
  areas: { slug: string; name: string }[];
  closed: boolean;
  next: { key: string; label: string; chips: string[]; index: number; total: number } | null;
  card: { title: string; details: { key: string; label: string; value: string; fromProfile: boolean }[] } | null;
  prefilled: Record<string, string>;
  profile: string[];
};
type Props = {
  lang: string;
  /** site = guest (sign-up at the card), portal / partner = signed-in company */
  mode: "site" | "portal" | "partner";
  /** site only: the page locale (account language) and the visitor's country */
  locale?: string;
  country?: string;
  brand?: string;
  matchesHref: string;
  /** small = inside the dashboard's chat */
  compact?: boolean;
  /** the dashboard chat heard "we sell …": open on that door with the words already in */
  initialDoor?: Door;
  initialText?: string;
  /** the door is chosen outside (home page front desk): no demand/supply switch in the header */
  fixedDoor?: boolean;
};
type Line = { who: "bot" | "me"; text: string };
type Stage = "door" | "text" | "ask" | "card" | "signup" | "busy" | "done";

const track = (name: string, props: Record<string, unknown>) => {
  const ph = (window as unknown as { posthog?: { capture: (n: string, p: Record<string, unknown>) => void } }).posthog;
  ph?.capture(name, props);
};

/**
 * The two-door chat (Javad 2026-12-25): pick a door, say it in your own words, answer the topic's own short questions
 * (one at a time, ready answers as buttons), confirm the card, and we find the other side. Guests sign up at the card
 * (moment of value); signed-in companies post at once. Names stay hidden until both sides say yes.
 */
export function TwoDoors({ lang, mode, locale, country, brand = "Legend Partner", matchesHref, compact, initialDoor, initialText, fixedDoor }: Props) {
  const c = exchangeCopy(lang);
  const [door, setDoor] = useState<Door | null>(initialDoor ?? null);
  const [stage, setStage] = useState<Stage>(initialDoor ? ((initialText ?? "").trim().length >= 8 ? "busy" : "text") : "door");
  const [text, setText] = useState(initialText ?? "");
  const [area, setArea] = useState<string | undefined>();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [turn, setTurn] = useState<Turn | null>(null);
  const [typed, setTyped] = useState("");
  const [lines, setLines] = useState<Line[]>(initialDoor ? ((initialText ?? "").trim().length >= 8 ? [] : [{ who: "bot", text: c.ask[initialDoor] }]) : [{ who: "bot", text: c.hello }]);
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [consent, setConsent] = useState(false);
  const [toPersona, setToPersona] = useState(true);
  // shown in the public marketplace without the company's name (Javad 2026-12-25); the company can untick it
  const [listed, setListed] = useState(true);
  const [told, setTold] = useState(false);
  const [result, setResult] = useState<{ status: string; intros?: number; mission?: boolean } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [lines, stage]);

  // on the public site, the corner "ask us" button hides while this chat is on screen (it covered the card on phones)
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mode !== "site" || !box.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => document.body.classList.toggle("xd-on-screen", e.isIntersecting), { threshold: 0.15 });
    io.observe(box.current);
    return () => { io.disconnect(); document.body.classList.remove("xd-on-screen"); };
  }, [mode]);

  const say = (who: Line["who"], t: string) => setLines((l) => [...l, { who, text: t }]);

  function open(d: Door) {
    setDoor(d);
    say("me", c.doors[d].title);
    say("bot", c.ask[d]);
    setStage("text");
    track("doors_open", { door: d, mode });
    setTimeout(() => field.current?.focus(), 50);
  }

  async function step(next: { text?: string; area?: string; answers?: Record<string, string>; door?: Door }) {
    const d = next.door ?? door;
    if (!d) return;
    setErr(null);
    const body = { door: d, text: next.text ?? text, area: next.area ?? area, answers: next.answers ?? answers, lang, ...(mode !== "site" && { side: mode }) };
    try {
      const r = await fetch("/api/v1/exchange/intake", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(String(r.status));
      const t = (await r.json()) as Turn;
      setTurn(t);
      setArea(t.area);
      // what the Persona already knows counts as answered (the company can still change it on the card)
      if (Object.keys(t.prefilled).length) setAnswers((a) => ({ ...t.prefilled, ...a }));
      if (t.profile.length && !told) {
        setTold(true);
        say("bot", `${c.fromProfile}: ${t.profile.join(" · ")}`);
      }
      if (t.closed) {
        setStage("text");
        return say("bot", c.closedArea);
      }
      if (t.next) {
        say("bot", t.next.label);
        setStage("ask");
      } else setStage("card");
    } catch {
      setErr(c.error);
      setStage("text");
    }
  }

  function sendText(e?: React.FormEvent) {
    e?.preventDefault();
    const t = text.trim();
    if (t.length < 8) return field.current?.focus();
    say("me", t);
    track("doors_text", { door, mode });
    void step({ text: t });
  }

  /** typed under the two doors without picking one: the words choose the door (the mode label can still change it) */
  function sendFree(e?: React.FormEvent) {
    e?.preventDefault();
    const t = text.trim();
    if (t.length < 8) return field.current?.focus();
    const d: Door = wantsOfferDoor(t) ? "offer" : "need";
    setDoor(d);
    say("me", t);
    setStage("busy");
    track("doors_text", { door: d, mode, free: true });
    void step({ text: t, door: d });
  }

  // opened from the dashboard chat with the words already said: go straight to the topic's next question
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initialDoor || (initialText ?? "").trim().length < 8) return;
    started.current = true;
    // the conversation above already shows these words, so the card starts at the first question
    void step({ text: initialText!.trim(), door: initialDoor });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function answer(value: string) {
    if (!turn?.next) return;
    const a = { ...answers, [turn.next.key]: value };
    setAnswers(a);
    say("me", value || "—");
    setTyped("");
    void step({ answers: a });
  }

  function changeArea(slug: string) {
    setPicking(false);
    setArea(slug);
    setAnswers({});
    const name = turn?.areas.find((x) => x.slug === slug)?.name ?? slug;
    say("me", name);
    void step({ area: slug, answers: {} });
  }

  async function post(extra: Record<string, unknown> = {}) {
    if (!door || !area) return;
    setErr(null);
    setStage("busy");
    try {
      const body = mode === "site"
        ? { door, text: text.trim(), area, answers, locale, country, company, email, website, consent: true, consentText: c.consent.replace("{brand}", brand), phone: "", listed, ...extra }
        : { door, text: text.trim(), area, answers: { ...turn?.prefilled, ...answers }, lang, side: mode, toPersona: mode === "portal" && toPersona, listed, ...extra };
      const r = await fetch("/api/v1/exchange/posts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 429) throw new Error("rate");
      if (!r.ok) throw new Error(String(r.status));
      const out = (await r.json()) as { status: string; intros?: number; mission?: boolean };
      setResult(out);
      setStage("done");
      track("doors_posted", { door, mode, area, intros: out.intros ?? 0 });
    } catch (e) {
      setErr((e as Error).message === "rate" ? c.rateLimited : c.error);
      setStage(mode === "site" ? "signup" : "card");
    }
  }

  function confirmCard() {
    track("doors_card_confirmed", { door, mode, area });
    if (mode === "site") setStage("signup");
    else void post();
  }

  function signup(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return setErr(c.consentNeeded);
    void post();
  }

  /** the visible mode label: switch door without losing the words typed */
  function switchDoor() {
    const d: Door = door === "need" ? "offer" : "need";
    setDoor(d);
    setAnswers({});
    setTurn(null);
    setStage("text");
    say("bot", c.ask[d]);
  }

  function restart() {
    setDoor(null);
    setStage("door");
    setText("");
    setArea(undefined);
    setAnswers({});
    setTurn(null);
    setResult(null);
    setTold(false);
    setLines([{ who: "bot", text: c.hello }]);
  }

  const q = turn?.next;
  return (
    <div ref={box} className={`xd ${compact ? "xd-compact" : ""}`}>
      <div className="xd-head">
        <span className="xd-head-mark" aria-hidden><Mark /></span>
        <span className="xd-head-meta">{c.meta}</span>
        {door && stage !== "done" && !fixedDoor && (
          <div className="xd-seg" role="group" aria-label={c.skill.label}>
            {(["need", "offer"] as Door[]).map((d) => (
              <button key={d} type="button" className={d === door ? "on" : ""} aria-pressed={d === door} onClick={() => d !== door && switchDoor()}>{d === "need" ? c.skill.need : c.skill.offerMode}</button>
            ))}
          </div>
        )}
      </div>
      <div className="xd-log" ref={log} aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className={`xd-msg ${l.who}`}>{l.who === "bot" && <span className="xd-msg-mark" aria-hidden><Mark /></span>}<span>{l.text}</span></div>
        ))}

        {stage === "door" && (
          <div className="xd-doors">
            {(["need", "offer"] as Door[]).map((d, i) => (
              <button key={d} type="button" className={`xd-door ${d}`} onClick={() => open(d)}>
                <span className="xd-door-top"><span className="xd-door-ico" aria-hidden>{d === "need" ? <IconNeed /> : <IconOffer />}</span><span className="xd-door-n" aria-hidden>0{i + 1}</span></span>
                <b>{c.doors[d].title}</b>
                <small>{c.doors[d].sub}</small>
              </button>
            ))}
          </div>
        )}

        {stage === "text" && door && (
          <div className="xd-chips">
            {c.examples[door].map((x) => (
              <button key={x} type="button" className="xd-chip" onClick={() => { setText(x); field.current?.focus(); }}>{x}</button>
            ))}
          </div>
        )}

        {stage === "ask" && q && (
          <div className="xd-ask">
            <div className="xd-progress-row">
              <span className="xd-step">{c.stepOf.replace("{i}", String(q.index + 1)).replace("{n}", String(q.total))}</span>
              <div className="xd-progress" aria-hidden>
                {Array.from({ length: q.total }, (_, i) => <span key={i} className={i <= q.index ? "on" : ""} />)}
              </div>
            </div>
            {turn && (
              <div className="xd-area muted small">
                {c.areaIs}: <b>{turn.areaName}</b> · <button type="button" className="xd-link" onClick={() => setPicking((p) => !p)}>{c.change}</button>
              </div>
            )}
            {picking && turn && (
              <div className="xd-chips">
                {turn.areas.map((a) => <button key={a.slug} type="button" className={`xd-chip ${a.slug === turn.area ? "on" : ""}`} onClick={() => changeArea(a.slug)}>{a.name}</button>)}
              </div>
            )}
            <div className="xd-chips">
              {q.chips.map((x) => <button key={x} type="button" className="xd-chip" onClick={() => answer(x)}>{x}</button>)}
            </div>
            <form className="xd-row" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) answer(typed.trim()); }}>
              <input id="xd-answer" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={c.typeAnswer} aria-label={q.label} maxLength={300} />
              <button className="btn primary" disabled={!typed.trim()}>{c.next}</button>
              <button type="button" className="btn" onClick={() => answer("")}>{c.skip}</button>
            </form>
          </div>
        )}

        {(stage === "card" || stage === "signup" || stage === "busy") && turn?.card && door && (
          <div className="xd-card">
            <div className="xd-card-hd"><b>{c.card[door]}</b><span className="badge gray">{turn.areaName}</span></div>
            <div className="xd-card-row"><span>{c.what}</span><span>{turn.card.title}</span></div>
            {turn.card.details.map((d) => <div key={d.key} className="xd-card-row"><span>{d.label}</span><span>{d.value}{d.fromProfile && <small className="xd-tag">{c.profileTag}</small>}</span></div>)}
            {stage === "card" && (
              <label className="xd-consent"><input id="xd-listed" type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} /> <span>{marketCopy(lang).listed.label}</span></label>
            )}
            {stage === "card" && mode === "portal" && (
              <label className="xd-consent"><input id="xd-persona" type="checkbox" checked={toPersona} onChange={(e) => setToPersona(e.target.checked)} /> <span>{c.toPersona}</span></label>
            )}
            {stage === "card" && (
              <div className="xd-row">
                <button type="button" className="btn primary" onClick={confirmCard}>{c.confirm[door]}</button>
                <button type="button" className="btn" onClick={() => { setAnswers({}); setStage("text"); say("bot", c.ask[door]); }}>{c.edit}</button>
              </div>
            )}
          </div>
        )}

        {(stage === "signup" || (stage === "busy" && mode === "site")) && (
          <form className="xd-signup" onSubmit={signup}>
            <b>{c.signupTitle}</b>
            <p className="muted small">{c.signupSub}</p>
            <label htmlFor="xd-company">{c.company}</label>
            <input id="xd-company" required minLength={2} maxLength={120} value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" />
            <label htmlFor="xd-email">{c.email}</label>
            <input id="xd-email" type="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <label htmlFor="xd-website">{c.website}</label>
            <input id="xd-website" maxLength={300} value={website} onChange={(e) => setWebsite(e.target.value)} autoComplete="url" placeholder="https://" />
            <span className="muted small">{c.websiteHint}</span>
            <label className="xd-consent"><input id="xd-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{c.consent.replace("{brand}", brand)}</span></label>
            <button className="btn primary" disabled={stage === "busy"}>{stage === "busy" ? c.busy : c.send}</button>
          </form>
        )}

        {stage === "done" && door && result && (
          <div className="xd-done">
            <b>✓ {c.done[door]}</b>
            {result.status === "sent" ? (
              <p>{c.doneSent}</p>
            ) : (
              <>
                <p>{result.intros ? c.doneMatches.replace("{n}", String(result.intros)) : door === "need" && result.mission ? c.doneMission : c.doneNone[door]}</p>
                {mode === "site" && <p className="muted small">{c.doneEmail}</p>}
              </>
            )}
            <div className="xd-row">
              {mode !== "site" && <a className="btn primary" href={matchesHref}>{c.open}</a>}
              <button type="button" className="btn" onClick={restart}>{c.again}</button>
            </div>
          </div>
        )}
        {err && <div className="callout bad small" role="alert">{err}</div>}
      </div>

      {stage === "door" && (
        <form className="xd-composer" onSubmit={sendFree}>
          <textarea id="xd-free" ref={field} rows={compact ? 1 : 2} value={text} onChange={(e) => setText(e.target.value)} placeholder={c.freeText} maxLength={2000} aria-label={c.freeText}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendFree(); } }} />
          <button className="btn primary" disabled={text.trim().length < 8} aria-label={c.next}>{c.next} <span className="xd-arrow" aria-hidden>→</span></button>
        </form>
      )}
      {stage === "text" && door && (
        <form className="xd-composer" onSubmit={sendText}>
          <textarea id="xd-text" ref={field} rows={compact ? 2 : 3} value={text} onChange={(e) => setText(e.target.value)} placeholder={c.placeholder[door]} maxLength={2000}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendText(); } }} />
          <button className="btn primary" disabled={text.trim().length < 8} aria-label={c.next}>{c.next} <span className="xd-arrow" aria-hidden>→</span></button>
        </form>
      )}
      <div className="xd-foot muted small">{c.disclosure}</div>
    </div>
  );
}

/** the brand mark (Pact 2): ink L + orange square */
function Mark() {
  return (
    <svg viewBox="0 0 100 100" width="16" height="16" focusable="false"><path d="M10 10H34V66H90V90H10Z" fill="currentColor" /><rect x="44" y="10" width="46" height="46" fill="#ff5a1f" /></svg>
  );
}
function IconNeed() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" focusable="false"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5.5 5.5" /></svg>
  );
}
function IconOffer() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" focusable="false"><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></svg>
  );
}
