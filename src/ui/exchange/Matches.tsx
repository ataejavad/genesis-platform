"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { exchangeCopy } from "@/config/exchange-copy";
import { marketCopy } from "@/config/market-copy";
import "./exchange.css";

type Intro = {
  id: string;
  side: "need" | "offer";
  mine: string;
  other: { kind: "need" | "offer"; title: string; text: string; area: string; country: string | null; details: Record<string, string> };
  fit: number;
  why: string[];
  myAnswer: string | null;
  theirAnswer: string | null;
  status: string;
  roomId: string | null;
};
type Post = { id: string; kind: "need" | "offer"; title: string; area: string; status: string; expiresAt: string; matches: number; listed?: boolean };

/** The company's needs and offers, and the matches waiting for its yes or no (double opt-in, names hidden). */
export function Matches({ lang, side, posts, intros, roomsHref }: { lang: string; side: "portal" | "partner"; posts: Post[]; intros: Intro[]; roomsHref: string }) {
  const c = exchangeCopy(lang).matches;
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const day = (s: string) => new Date(s).toLocaleDateString(lang);

  async function call(url: string, body: Record<string, unknown>, key: string) {
    setBusy(key);
    setErr(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, side }) });
      if (!r.ok) throw new Error(String(r.status));
      router.refresh();
    } catch {
      setErr(exchangeCopy(lang).error);
    } finally {
      setBusy(null);
    }
  }

  const mk = marketCopy(lang).listed;
  const why = (w: string) => (w === "interest" ? marketCopy(lang).agent.why.interest : w === "area" ? c.why.area : w === "country" ? c.why.country : w.startsWith("word:") ? `${c.why.word} «${w.slice(5)}»` : w);
  const state = (i: Intro) => {
    if (i.status === "connected" || i.status === "introduced") return i.roomId ? <a className="btn sm primary" href={`${roomsHref}/${i.roomId}`}>{c.openRoom}</a> : <span>✓ {c.connected} {c.byHand}</span>;
    if (i.status === "waiting_check") return <span>✓ {c.waitingCheck}</span>;
    if (i.status === "declined") return <span className="muted">{c.declined}</span>;
    if (i.status === "expired") return <span className="muted">{c.expired}</span>;
    if (i.myAnswer === "yes") return <span>✓ {c.youSaid} {c.waitingThem}</span>;
    return (
      <div className="xd-row">
        <button className="btn sm primary" disabled={busy === i.id} onClick={() => call(`/api/v1/exchange/intros/${i.id}`, { answer: "yes" }, i.id)}>{c.yes}</button>
        <button className="btn sm" disabled={busy === i.id} onClick={() => call(`/api/v1/exchange/intros/${i.id}`, { answer: "no" }, i.id)}>{c.no}</button>
      </div>
    );
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      {err && <div className="callout bad small" role="alert">{err}</div>}
      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>{c.waitingYou}</h2>
        <p className="muted small" style={{ margin: 0 }}>{c.privacy}</p>
        {intros.length === 0 ? <p className="muted">{posts.length ? exchangeCopy(lang).doneNone[posts[0].kind] : c.empty}</p> : (
          <div className="xm-list">
            {intros.map((i) => (
              <article key={i.id} className={`xm-item ${i.status === "proposed" && !i.myAnswer ? "wait" : ""}`}>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <span className="badge">{i.other.kind === "need" ? c.need : c.offer}</span>
                  <span className="badge gray">{i.other.area}</span>
                  {i.other.country && <span className="badge gray ltr">{i.other.country}</span>}
                  <span className="spacer" />
                  <span className="xm-fit">{i.fit}% {c.fits}</span>
                </div>
                <b>{i.other.title}</b>
                {i.other.text.trim() !== i.other.title.trim() && <p className="muted small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{i.other.text}</p>}
                {Object.keys(i.other.details).length > 0 && <div className="small">{Object.values(i.other.details).join(" · ")}</div>}
                <div className="xm-why">{i.why.map((w) => <span key={w} className="badge gray">{why(w)}</span>)}</div>
                <div className="muted small">↔ {i.mine}</div>
                {state(i)}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="stack" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>{c.yourPosts}</h2>
        {posts.length === 0 ? <p className="muted">{c.empty}</p> : (
          <div className="xm-list">
            {posts.map((p) => (
              <article key={p.id} className="xm-item">
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <span className="badge">{p.kind === "need" ? c.need : c.offer}</span>
                  <span className="badge gray">{p.area}</span>
                  <span className="badge gray">{c.status[p.status] ?? p.status}</span>
                  {p.status === "open" && <span className={`badge ${p.listed ? "" : "gray"}`}>{p.listed ? mk.on : mk.off}</span>}
                  <span className="spacer" />
                  <span className="muted small">{c.matchesN.replace("{n}", String(p.matches))}{p.status === "open" ? ` · ${c.until.replace("{date}", day(p.expiresAt))}` : ""}</span>
                </div>
                <b>{p.title}</b>
                {(p.status === "open" || p.status === "expired") && (
                  <div className="xd-row">
                    <button className="btn sm" disabled={busy === p.id} onClick={() => call(`/api/v1/exchange/posts/${p.id}`, { action: "renew" }, p.id)}>{c.renew}</button>
                    {p.status === "open" && <button className="btn sm" disabled={busy === p.id} onClick={() => call(`/api/v1/exchange/posts/${p.id}`, { action: "close" }, p.id)}>{c.close}</button>}
                    {p.status === "open" && <button className="btn sm" disabled={busy === p.id} onClick={() => call(`/api/v1/exchange/posts/${p.id}`, { action: p.listed ? "unlist" : "list" }, p.id)}>{p.listed ? mk.hide : mk.show}</button>}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
