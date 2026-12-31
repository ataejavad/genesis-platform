"use client";

import { useEffect, useState } from "react";
import { exchangeCopy } from "@/config/exchange-copy";
import type { HeroCopy } from "@/config/hero-copy";
import type { StructureCopy } from "@/config/structure-copy";
import { wantsOfferDoor } from "@/lib/exchange-rules";
import type { PersonaPreview } from "@/server/persona-preview";
import type { ForYouCopy } from "@/config/foryou-copy";
import { TwoDoors } from "@/ui/exchange/TwoDoors";
import "@/ui/exchange/exchange.css";
import { BuyerPreview } from "./BuyerPreview";
import { QuickCheck } from "./QuickCheck";
import { track } from "./track";

type Door = "need" | "offer" | "buyers" | "check";
type Trade = { industry: string; country: string; label: string };
type Props = {
  locale: string;
  h: HeroCopy;
  q: StructureCopy["quick"];
  brand: string;
  contact: { phone: string | null; whatsapp: string | null };
  where: string;
  country: string;
  trades: Trade[];
  initial?: { industry: string; country: string };
  known?: PersonaPreview | null;
  fy?: ForYouCopy["check"];
};

/**
 * Home page first screen (Javad 2026-12-26, third version): ONE chat box beside the headline. Four doors: demand and
 * supply (the two-door chat), find buyers (free buyer preview, the first service) and the free company check (name or
 * VAT number, formerly its own box under the headline). Typing without a door goes to demand or supply by the words.
 * "#find-buyers" anywhere on the page opens the buyers door.
 */
/** Free-check funnel: one anonymous count per opening (no cookie, no personal data). */
function countOpen() {
  fetch("/api/v1/funnel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step: "check_open" }), keepalive: true }).catch(() => {});
}

export function FrontDesk({ locale, h, q, brand, contact, where, country, trades, initial, known, fy }: Props) {
  const lang = locale.slice(0, 2);
  const x = exchangeCopy(lang);
  const [door, setDoor] = useState<Door | null>(known ? "check" : null);
  const [text, setText] = useState("");
  const [typed, setTyped] = useState("");

  useEffect(() => {
    const fromHash = () => {
      if (window.location.hash === "#find-buyers") {
        setDoor("buyers");
        document.getElementById("front-desk")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      // the "Free company check" button under the home title (Javad 2026-12-31): the check starts here, in this box
      if (window.location.hash === "#free-check") {
        setDoor("check");
        countOpen();
        document.getElementById("front-desk")?.scrollIntoView({ block: "center" });
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const open = (d: Door, t = "") => {
    setTyped(t);
    setDoor(d);
    if (d === "check") countOpen();
    track("front_desk_open", { door: d, typed: !!t });
  };
  const doors: { d: Door; t: string; s: string; ico: React.ReactNode }[] = [
    { d: "buyers", t: h.desk.buyers.t, s: h.desk.buyers.d, ico: <IconBuyers /> },
    { d: "offer", t: x.doors.offer.title, s: x.doors.offer.sub, ico: <IconOffer /> },
    { d: "need", t: x.doors.need.title, s: x.doors.need.sub, ico: <IconNeed /> },
    { d: "check", t: h.desk.check.t, s: h.desk.check.d, ico: <IconCheck /> },
  ];
  const back = door && (
    <button type="button" className="lp-fd-back" onClick={() => setDoor(null)}>
      <span aria-hidden="true" className="xd-arrow">←</span> {h.desk.back}
    </button>
  );

  // demand / supply: the two-door chat itself is the box
  if (door === "need" || door === "offer")
    return (
      <div className="lp-fd" id="front-desk">
        {back}
        <TwoDoors key={door + typed} lang={lang} mode="site" locale={locale} country={country} brand={brand} matchesHref="/portal/matches" initialDoor={door} initialText={typed} fixedDoor />
      </div>
    );

  const label = door ? doors.find((o) => o.d === door)?.t : null;
  return (
    <div className="lp-fd" id="front-desk">
      {back}
      <div className="xd lp-fd-box">
        <div className="xd-head">
          <span className="xd-head-mark" aria-hidden><Mark /></span>
          <span className="xd-head-meta">{label ?? x.meta}</span>
        </div>
        {!door && (
          <div className="lp-fd-start">
            <div className="xd-msg bot"><span className="xd-msg-mark" aria-hidden><Mark /></span><span>{h.desk.hello}</span></div>
            <div className="lp-fd-doors">
              {doors.map((o, i) => (
                <button key={o.d} type="button" className={`lp-fd-door ${o.d === "buyers" ? "hl" : ""}`} onClick={() => open(o.d)}>
                  <span className="top"><span className="ico" aria-hidden>{o.ico}</span><span className="n" aria-hidden>0{i + 1}</span></span>
                  <b>{o.t}</b>
                  <span className="s">{o.s}</span>
                </button>
              ))}
            </div>
            <form className="lp-fd-free" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t.length >= 8) open(wantsOfferDoor(t) ? "offer" : "need", t); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder={x.freeText} aria-label={h.desk.hello} />
              <button className="lp-btn or" type="submit" disabled={text.trim().length < 8}>→</button>
            </form>
          </div>
        )}
        {door === "buyers" && (
          <div className="lp-fd-body">
            <BuyerPreview locale={locale} h={h} q={q} brand={brand} contact={contact} where={where} />
          </div>
        )}
        {door === "check" && (
          <div className="lp-fd-body">
            {!known && <p className="lp-fd-hint">{h.desk.checkHint}</p>}
            <QuickCheck locale={locale} q={q} brand={brand} trades={trades} initial={initial} contact={contact} known={known} fy={fy} variant="check" />
          </div>
        )}
      </div>
    </div>
  );
}

function Mark() {
  return <svg viewBox="0 0 100 100" width="16" height="16" focusable="false"><path d="M10 10H34V66H90V90H10Z" fill="currentColor" /><rect x="44" y="10" width="46" height="46" fill="#ff5a1f" /></svg>;
}
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "square" as const };
function IconNeed() {
  return <svg viewBox="0 0 24 24" width="22" height="22" {...stroke} focusable="false"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5.5 5.5" /></svg>;
}
function IconOffer() {
  return <svg viewBox="0 0 24 24" width="22" height="22" {...stroke} focusable="false"><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></svg>;
}
function IconBuyers() {
  return <svg viewBox="0 0 24 24" width="22" height="22" {...stroke} focusable="false"><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c1.8.9 3 2.8 3 5.5" /></svg>;
}
function IconCheck() {
  return <svg viewBox="0 0 24 24" width="22" height="22" {...stroke} focusable="false"><path d="M4 4h12l4 4v12H4z" /><path d="M8 13l3 3 5-6" /></svg>;
}
