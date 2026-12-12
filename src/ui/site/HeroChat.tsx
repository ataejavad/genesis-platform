"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { chatCopy } from "@/config/chat-copy";
import { isEmail } from "@/lib/chat-match";
import { pick, products } from "@/mock/site";
import { wantsHuman } from "@/lib/site-chat-rules";
import { track } from "./track";

type Msg = { role: "user" | "assistant"; text: string };
type Turn = { reply: string; next: string; solution: string | null; industry: string | null; needs: string[]; options: string[] };
type Stage = "chat" | "busy" | "email" | "consent";

/**
 * The hero conversation (Javad 2026-12-11): a visitor who describes a problem gets a short answer right in the hero.
 * When they are vague, the chat asks up to three short questions with answer buttons to find the real problem,
 * then shows the matching solution and offers that our team sets it up (a person answers within a working day).
 */
export function HeroChat({ locale, brand, industry, first, onCheck, onClose }: { locale: string; brand: string; industry: string | null; first: string; onCheck: () => void; onClose: () => void }) {
  const f = chatCopy(locale);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [stage, setStage] = useState<Stage>("chat");
  const [input, setInput] = useState("");
  const [email, setEmail] = useState("");
  const [needs, setNeeds] = useState<string[]>([]);
  const [trade, setTrade] = useState<string | null>(industry);
  const log = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const consentText = f.consent.replace("{brand}", brand);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [msgs, stage]);

  async function send(text: string, history: Msg[] = msgs) {
    text = text.trim();
    if (!text || stage === "busy") return;
    const all = [...history, { role: "user" as const, text }];
    setMsgs(all);
    setInput("");
    setTurn(null);
    if (stage === "email") {
      if (!isEmail(text)) return setMsgs([...all, { role: "assistant", text: f.badEmail }]);
      setEmail(text);
      setMsgs([...all, { role: "assistant", text: `${f.consentAsk} ${locale.startsWith("fa") ? `«${consentText}»` : `“${consentText}”`}` }]);
      return setStage("consent");
    }
    setStage("busy");
    const r = await fetch("/api/v1/site-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ locale, page: window.location.pathname, industry: trade, discover: true, entrance: "hero", transcript: all.slice(-20) }),
    }).catch(() => null);
    const t: Turn | null = r?.ok ? await r.json() : null;
    setStage("chat");
    if (!t) return setMsgs([...all, { role: "assistant", text: f.error }]);
    setMsgs([...all, { role: "assistant", text: t.reply }]);
    setTurn(t);
    if (t.industry) setTrade(t.industry);
    if (t.needs.length) setNeeds((n) => [...new Set([...n, ...t.needs])]);
    track("hero_chat_turn", { by: (t as Turn & { by?: string }).by, next: t.next, solution: t.solution, turns: all.filter((m) => m.role === "user").length });
    if (t.next === "human" && wantsHuman(text)) askHuman([...all, { role: "assistant", text: t.reply }]);
  }

  function askHuman(history: Msg[] = msgs) {
    setTurn(null);
    setMsgs([...history, { role: "assistant", text: f.askEmail }]);
    setStage("email");
    track("hero_human_start");
  }

  async function decide(yes: boolean) {
    const all = [...msgs, { role: "user" as const, text: yes ? f.yes : f.no }];
    if (!yes) {
      setMsgs([...all, { role: "assistant", text: f.notSent }]);
      return setStage("chat");
    }
    setMsgs(all);
    setStage("busy");
    const r = await fetch("/api/v1/site-chat/human", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, locale, industry: trade, needs, consent: true, consentText }) }).catch(() => null);
    setMsgs([...all, { role: "assistant", text: r?.ok ? f.sent : f.error }]);
    setStage("chat");
    if (r?.ok) track("hero_human_sent", { needs });
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void send(first, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sol = turn?.solution ? products.find((p) => p.slug === turn.solution) : undefined;
  return (
    <div className="lp-hchat" aria-live="polite">
      <div className="log" ref={log}>
        {msgs.map((m, i) => <div key={i} className={`m ${m.role === "user" ? "me" : "them"}`}>{m.text}</div>)}
        {stage === "busy" && <div className="m them typing" aria-label="…"><span /><span /><span /></div>}
        {sol && stage === "chat" && (
          <div className="sol">
            <span className="ico" aria-hidden="true">{sol.icon}</span>
            <div>
              <b>{pick(sol.name, locale)}</b>
              <span>{pick(sol.kind, locale)}</span>
              <span className="price">{f.hero.from} €{sol.plans[0].price}{f.hero.perMonth}</span>
            </div>
            <Link className="lp-link" href={`/${locale}/market/${sol.slug}`} onClick={() => track("hero_solution_open", { solution: sol.slug })}>{f.seeSolution} →</Link>
          </div>
        )}
      </div>
      <div className="opts">
        {stage === "chat" && turn?.options.map((o) => <button key={o} type="button" className="chip" onClick={() => void send(o)}>{o}</button>)}
        {stage === "consent" && (
          <>
            <button type="button" className="chip" onClick={() => void decide(true)}>{f.yes}</button>
            <button type="button" className="chip" onClick={() => void decide(false)}>{f.no}</button>
          </>
        )}
        {stage === "chat" && turn && !turn.options.length && (
          <>
            {sol && <button type="button" className="chip strong" onClick={() => askHuman()}>{f.hero.implement}</button>}
            {!sol && <button type="button" className="chip" onClick={() => askHuman()}>{f.talk}</button>}
            <button type="button" className="chip" onClick={onCheck}>{f.hero.check}</button>
          </>
        )}
      </div>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} type={stage === "email" ? "email" : "text"} maxLength={500} aria-label={f.hero.placeholder} placeholder={stage === "email" ? f.askEmail : f.hero.placeholder} disabled={stage === "consent"} />
        <button className="lp-btn or" disabled={stage === "busy" || stage === "consent"}>{f.hero.go}</button>
      </form>
      <div className="foot">
        <span className="note">{f.hero.ai} · {f.privacy}</span>
        <button type="button" className="lp-link" onClick={onClose}>← {f.hero.back}</button>
      </div>
    </div>
  );
}
