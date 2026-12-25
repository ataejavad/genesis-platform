"use client";

import { useMemo, useState } from "react";
import type { MarketCopy } from "@/config/market-copy";
import { TwoDoors } from "@/ui/exchange/TwoDoors";
import "./market.css";

type Door = "need" | "offer";
export type BoardCard = { id: string; kind: Door; title: string; area: string; areaName: string; country: string | null; countryName: string | null; details: { label: string; value: string }[]; since: string; until: string; trust: "basic" | "verified" | null };
export type BoardTender = { id: string; title: string; buyer: string; countryName: string; areaName: string | null; url: string; deadline: string | null };

type Props = {
  c: MarketCopy;
  kind: Door;
  cards: BoardCard[];
  tenders?: BoardTender[];
  areas: { slug: string; name: string }[];
  locale: string;
  lang: string;
  country: string;
  brand: string;
  /** signed-in company: "portal" | "partner"; null = guest (answers through the two-door chat with a free account) */
  side: "portal" | "partner" | null;
};

const fmt = (iso: string, lang: string) => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "medium" }).format(new Date(iso));

/** Demand or Supply list: cards without names, area chips and search, "interested" on each card. */
export function MarketBoard({ c, kind, cards, tenders = [], areas, locale, lang, country, brand, side }: Props) {
  const [area, setArea] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<Record<string, "busy" | "sent" | "own" | "limit" | "error">>({});
  const [guest, setGuest] = useState<BoardCard | null>(null);
  const match = (s: string) => {
    const t = q.trim().toLowerCase();
    return !t || s.toLowerCase().includes(t);
  };
  const shown = useMemo(() => cards.filter((x) => (!area || x.area === area) && match([x.title, x.areaName, x.countryName ?? "", ...x.details.map((d) => d.value)].join(" "))), [cards, area, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownTenders = useMemo(() => tenders.filter((t) => !area && match([t.title, t.buyer, t.areaName ?? ""].join(" "))), [tenders, area, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const used = new Set(cards.map((x) => x.area));
  const answer = kind === "need" ? c.card.interestNeed : c.card.interestOffer;

  async function send(card: BoardCard) {
    setState((s) => ({ ...s, [card.id]: "busy" }));
    const r = await fetch("/api/v1/market/interest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ post: card.id, text: text.trim().length >= 8 ? text.trim() : undefined, lang, side }) }).catch(() => null);
    const code = r && !r.ok ? ((await r.json().catch(() => null)) as { error?: { code?: string } } | null)?.error?.code : null;
    setState((s) => ({ ...s, [card.id]: r?.ok ? "sent" : code === "own_post" ? "own" : code === "rate_limited" ? "limit" : "error" }));
    if (r?.ok) {
      setOpen(null);
      setText("");
    }
  }

  return (
    <>
      <div className="lp-mk-filters">
        <div className="chips" role="group" aria-label={c.filter.all}>
          <button type="button" className={`chip ${!area ? "on" : ""}`} aria-pressed={!area} onClick={() => setArea(null)}>{c.filter.all}</button>
          {areas.filter((a) => used.has(a.slug)).map((a) => <button key={a.slug} type="button" className={`chip ${area === a.slug ? "on" : ""}`} aria-pressed={area === a.slug} onClick={() => setArea(a.slug)}>{a.name}</button>)}
        </div>
        <input type="search" className="lp-mk-search" placeholder={c.filter.search} aria-label={c.filter.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {shown.length > 0 ? (
        <div className="mk-grid">
          {shown.map((x) => {
            const st = state[x.id];
            return (
              <article key={x.id} className={`mk-card ${x.kind}`} id={`p-${x.id.slice(0, 8)}`}>
                <div className="hd"><span className="k">{c.card[x.kind]}</span><span className="c">{x.countryName ?? ""}</span></div>
                <div className="bd">
                  <h3>{x.title}</h3>
                  <div className="meta">
                    <span className="tag">{x.areaName}</span>
                    {x.trust && <span className="tag ok">{x.trust === "verified" ? c.card.verified : c.card.basic}</span>}
                  </div>
                  {x.details.length > 0 && <dl>{x.details.map((d) => <div key={d.label} style={{ display: "contents" }}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}</dl>}
                  <span className="hidden">{c.card.hidden}</span>
                </div>
                {st === "sent" ? (
                  <p className="ok-line" role="status">{c.interest.sent}</p>
                ) : open === x.id ? (
                  <form className="reply" onSubmit={(e) => { e.preventDefault(); void send(x); }}>
                    <label className="small" htmlFor={`mk-t-${x.id}`}>{c.card.textHint} <span className="muted">({c.card.optional})</span></label>
                    <textarea id={`mk-t-${x.id}`} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
                    <div className="acts"><button className="lp-btn or sm" disabled={st === "busy"}>{c.card.send}</button><button type="button" className="lp-link" onClick={() => setOpen(null)}>{c.card.cancel}</button></div>
                  </form>
                ) : (
                  <div className="ft">
                    <span>{c.card.since.replace("{date}", fmt(x.since, lang))}</span>
                    <button type="button" className="lp-btn or sm" onClick={() => (side ? setOpen(x.id) : setGuest(x))}>{answer}</button>
                  </div>
                )}
                {st && st !== "sent" && st !== "busy" && <p className="err-line" role="alert">{st === "own" ? c.interest.own : st === "limit" ? c.interest.limit : c.interest.error}</p>}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mk-empty">
          <span>{c.empty[kind]}</span>
          <a className="lp-btn line sm" href={side ? `/${side}/matches` : `/${locale}#two-doors`}>{c.empty.post[kind]}</a>
        </div>
      )}

      {guest && (
        <div className="mk-guest" id="mk-guest">
          <h3>{c.guest.title}</h3>
          <p>{c.guest.text} <a className="lp-link" href={`/portal/login?next=${encodeURIComponent(`/${locale}/persona/marketplace?tab=${kind === "need" ? "demand" : "supply"}`)}`}>{c.guest.login}</a></p>
          <TwoDoors key={guest.id} lang={lang} mode="site" locale={locale} country={country} brand={brand} matchesHref="/portal/matches" initialDoor={kind === "need" ? "offer" : "need"} initialText={(kind === "need" ? c.auto.offer : c.auto.need).replace("{title}", guest.title)} />
        </div>
      )}

      {kind === "need" && shownTenders.length > 0 && (
        <>
          <div className="mk-sub"><h2>{c.tender.heading}</h2><p>{c.tender.note}</p></div>
          <div className="mk-grid">
            {shownTenders.map((t) => (
              <article key={t.id} className="mk-card tender">
                <div className="hd"><span className="k">{c.tender.badge}</span><span className="c">{t.countryName}</span></div>
                <div className="bd">
                  <h3>{t.title}</h3>
                  <div className="meta">{t.areaName && <span className="tag">{t.areaName}</span>}<span className="tag">TED</span></div>
                  <dl>
                    <dt>{c.tender.buyer}</dt><dd>{t.buyer}</dd>
                    <dt>{c.tender.deadline}</dt><dd>{t.deadline ? fmt(t.deadline, lang) : c.tender.noDeadline}</dd>
                  </dl>
                </div>
                <div className="ft"><span>TED · EU</span><a className="lp-btn line sm" href={t.url} target="_blank" rel="noopener noreferrer">{c.tender.open} ↗</a></div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}
