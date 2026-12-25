"use client";

import { useState } from "react";
import type { MarketCopy } from "@/config/market-copy";
import "./market.css";

type Agent = { id: string; kind: "own" | "outside"; name: string; mission: "find" | "sell"; brief: string; areaName: string | null; countries: string[]; budget: string | null; until: string | null; authority: "notify" | "interest"; public: boolean; status: string; lastRunAt: string | null; key: { prefix: string; lastUsedAt: string | null; revoked: boolean } | null };
type Hit = { id: string; agentId: string; fit: number; why: string[]; status: string; at: string; post: { id: string; kind: "need" | "offer"; title: string; areaName: string | null; country: string | null; open: boolean } | null; tender: { title: string; buyer: string; country: string; url: string; deadline: string | null } | null };

type Props = {
  c: MarketCopy;
  lang: string;
  side: "portal" | "partner";
  agents: Agent[];
  hits: Hit[];
  areas: { slug: string; name: string }[];
  countries: { code: string; label: string }[];
  mcpUrl: string;
  apiUrl: string;
};

const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
const fmt = (iso: string, lang: string) => new Intl.DateTimeFormat({ it: "it-IT", de: "de-DE", fa: "fa-IR" }[lang] ?? "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const plusDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

/** The company's marketplace agents: what they found, the set-up conversation, and keys for its own outside agent. */
export function AgentPanel({ c, lang, side, agents, hits, areas, countries, mcpUrl, apiUrl }: Props) {
  const a = c.agent;
  const own = agents.filter((x) => x.kind === "own");
  const outside = agents.filter((x) => x.kind === "outside");
  const [setup, setSetup] = useState(own.length === 0);
  const [hitState, setHitState] = useState<Record<string, string>>({});
  const reload = () => window.location.reload();
  const why = (w: string) => (w.startsWith("word:") ? a.why.word.replace("{w}", w.slice(5)) : (a.why as Record<string, string>)[w] ?? w);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="callout ai">{a.never}</div>

      {/* what the agents found */}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{a.results}</h2>
        {hits.length === 0 ? (
          <p className="muted">{a.noResults}</p>
        ) : (
          <div className="mk-grid">
            {hits.map((h) => {
              const st = hitState[h.id] ?? h.status;
              return (
                <article key={h.id} className={`mk-card ${h.tender ? "tender" : (h.post?.kind ?? "need")}`}>
                  <div className="hd"><span className="k">{h.tender ? c.tender.badge : c.card[h.post!.kind]}</span><span className="c">{h.tender?.country ?? h.post?.country ?? ""}</span></div>
                  <div className="bd">
                    <h3>{h.tender?.title ?? h.post?.title}</h3>
                    <div className="meta">{h.why.map((w) => <span key={w} className="tag">{why(w)}</span>)}</div>
                    {h.tender && <dl><dt>{c.tender.buyer}</dt><dd>{h.tender.buyer}</dd><dt>{c.tender.deadline}</dt><dd>{h.tender.deadline ? fmt(h.tender.deadline, lang).split(",")[0] : c.tender.noDeadline}</dd></dl>}
                    {h.post && <span className="hidden">{c.card.hidden}</span>}
                  </div>
                  <div className="ft">
                    <span>{fmt(h.at, lang)}</span>
                    {h.tender ? (
                      <a className="lp-btn line sm" href={h.tender.url} target="_blank" rel="noopener noreferrer">{a.tenderOpen} ↗</a>
                    ) : st === "interested" ? (
                      <b style={{ color: "#127a4f" }}>{a.done}</b>
                    ) : st === "dropped" ? (
                      <span>{a.dropped}</span>
                    ) : h.post && !h.post.open ? (
                      <span>{a.closed}</span>
                    ) : (
                      <span style={{ display: "flex", gap: 8 }}>
                        <button type="button" className="btn primary" disabled={st === "busy"} onClick={async () => { setHitState((s) => ({ ...s, [h.id]: "busy" })); const r = await post(`/api/v1/market/hits/${h.id}`, { action: "interest", side, lang }); setHitState((s) => ({ ...s, [h.id]: r?.ok ? "interested" : "new" })); }}>{a.interested}</button>
                        <button type="button" className="btn" onClick={async () => { await post(`/api/v1/market/hits/${h.id}`, { action: "drop", side }); setHitState((s) => ({ ...s, [h.id]: "dropped" })); }}>{a.drop}</button>
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* own agents */}
      <section className="card">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>{a.title}</h2>
          {!setup && <button type="button" className="btn primary" onClick={() => setSetup(true)}>+ {a.add}</button>}
        </div>
        <p className="muted">{a.sub}</p>
        {own.length === 0 && !setup && <p className="muted">{a.none}</p>}
        {own.map((x) => (
          <div key={x.id} className="mk-card" style={{ marginBottom: 12 }}>
            <div className="hd"><span className="k">{x.name === "Supplier search" ? a.nameFind : x.name === "Customer search" ? a.nameSell : x.name}</span><span className="c">{x.status === "active" ? a.state.active : a.state.paused}</span></div>
            <div className="bd">
              <h3>{x.mission === "find" ? c.agents.find : c.agents.sell}: {x.brief}</h3>
              <dl>
                <dt>{a.steps.area.replace(/[?؟]$/, "")}</dt><dd>{x.areaName ?? a.steps.anyArea}</dd>
                <dt>{c.agents.where}</dt><dd>{x.countries.length ? x.countries.map((cc) => countries.find((k) => k.code === cc)?.label ?? cc).join(", ") : a.steps.anyCountry}</dd>
                {x.budget && <><dt>{a.steps.budget.replace(/ \(.*\)$/, "")}</dt><dd>{x.budget}</dd></>}
                <dt>{a.steps.authority.replace(/[?؟]$/, "")}</dt><dd>{a.canSay[x.authority]}</dd>
                <dt>{a.steps.public.replace(/[?؟]$/, "")}</dt><dd>{x.public ? a.steps.publicYes : a.steps.publicNo}</dd>
              </dl>
            </div>
            <div className="ft">
              <span>{x.lastRunAt ? a.lastRun.replace("{date}", fmt(x.lastRunAt, lang)) : a.never_ran}</span>
              <span style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn" onClick={async () => { await post(`/api/v1/market/agents/${x.id}`, { status: x.status === "active" ? "paused" : "active", side }); reload(); }}>{x.status === "active" ? a.pause : a.resume}</button>
                <button type="button" className="btn" onClick={async () => { await post(`/api/v1/market/agents/${x.id}`, { status: "ended", side }); reload(); }}>{a.end}</button>
              </span>
            </div>
          </div>
        ))}
        {setup && <AgentSetup c={c} side={side} areas={areas} countries={countries} onCancel={own.length ? () => setSetup(false) : undefined} onDone={reload} />}
      </section>

      {/* the company's own outside agent */}
      <KeySection c={c} lang={lang} side={side} agents={outside} mcpUrl={mcpUrl} apiUrl={apiUrl} onChange={reload} />
    </div>
  );
}

/** Five short questions with ready answers (no form), then the agent is on. */
function AgentSetup({ c, side, areas, countries, onCancel, onDone }: { c: MarketCopy; side: string; areas: { slug: string; name: string }[]; countries: { code: string; label: string }[]; onCancel?: () => void; onDone: () => void }) {
  const s = c.agent.steps;
  const STEPS = ["mission", "brief", "area", "countries", "limits", "authority", "public"] as const;
  const [i, setI] = useState(0);
  const [v, setV] = useState({ mission: "find" as "find" | "sell", brief: "", area: null as string | null, countries: [] as string[], budget: "", until: null as string | null, authority: "notify" as "notify" | "interest", public: false });
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const key = STEPS[i];
  const ok = key !== "brief" || v.brief.trim().length >= 8;
  const chip = (on: boolean, label: string, click: () => void) => <button key={label} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={click}>{label}</button>;
  async function save() {
    setState("busy");
    const r = await post("/api/v1/market/agents", { side, mission: v.mission, brief: v.brief.trim(), area: v.area, countries: v.countries, budget: v.budget.trim() || null, until: v.until, authority: v.authority, public: v.public });
    if (r?.ok) onDone();
    else setState("error");
  }
  const q = key === "mission" ? s.mission : key === "brief" ? s.brief[v.mission] : key === "area" ? s.area : key === "countries" ? s.countries : key === "limits" ? s.until : key === "authority" ? s.authority : s.public;
  return (
    <form className="xd-panel" style={{ border: "1px solid var(--line)", borderRadius: 4, padding: 16, display: "grid", gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (!ok) return; if (i < STEPS.length - 1) setI(i + 1); else void save(); }}>
      <small className="muted">{c.agent.stepOf.replace("{i}", String(i + 1)).replace("{n}", String(STEPS.length))}</small>
      <b>{q}</b>
      <div className="chips lp-mk-filters" style={{ marginBottom: 0 }}>
        <div className="chips">
          {key === "mission" && [chip(v.mission === "find", s.find, () => setV({ ...v, mission: "find" })), chip(v.mission === "sell", s.sell, () => setV({ ...v, mission: "sell" }))]}
          {key === "area" && [chip(!v.area, s.anyArea, () => setV({ ...v, area: null })), ...areas.map((a) => chip(v.area === a.slug, a.name, () => setV({ ...v, area: a.slug })))]}
          {key === "countries" && [chip(!v.countries.length, s.anyCountry, () => setV({ ...v, countries: [] })), ...countries.map((k) => chip(v.countries.includes(k.code), k.label, () => setV({ ...v, countries: v.countries.includes(k.code) ? v.countries.filter((x) => x !== k.code) : [...v.countries, k.code] })))]}
          {key === "limits" && [chip(v.until === plusDays(30), s.untilChips.m1, () => setV({ ...v, until: plusDays(30) })), chip(v.until === plusDays(90), s.untilChips.m3, () => setV({ ...v, until: plusDays(90) })), chip(!v.until, s.untilChips.none, () => setV({ ...v, until: null }))]}
          {key === "authority" && [chip(v.authority === "notify", s.notify, () => setV({ ...v, authority: "notify" })), chip(v.authority === "interest", s.interest, () => setV({ ...v, authority: "interest" }))]}
          {key === "public" && [chip(!v.public, s.publicNo, () => setV({ ...v, public: false })), chip(v.public, s.publicYes, () => setV({ ...v, public: true }))]}
        </div>
      </div>
      {key === "brief" && <textarea autoFocus rows={3} maxLength={500} placeholder={s.briefHint[v.mission]} value={v.brief} onChange={(e) => setV({ ...v, brief: e.target.value })} style={{ font: "inherit", border: "1px solid var(--line)", borderRadius: 4, padding: 10 }} />}
      {key === "limits" && <label className="small" style={{ display: "grid", gap: 6 }}>{s.budget}<input maxLength={120} placeholder={s.budgetHint} value={v.budget} onChange={(e) => setV({ ...v, budget: e.target.value })} /></label>}
      {key === "authority" && v.authority === "interest" && <small className="muted">{s.interestNote}</small>}
      {key === "public" && <small className="muted">{s.publicNote}</small>}
      {state === "error" && <p className="err" role="alert">{c.agent.error}</p>}
      <div className="row" style={{ gap: 8 }}>
        {i > 0 && <button type="button" className="btn" onClick={() => setI(i - 1)}>{c.agent.back}</button>}
        {i === 0 && onCancel && <button type="button" className="btn" onClick={onCancel}>{c.card.cancel}</button>}
        <button className="btn primary" disabled={!ok || state === "busy"}>{i < STEPS.length - 1 ? c.agent.next : c.agent.save}</button>
      </div>
    </form>
  );
}

function KeySection({ c, lang, side, agents, mcpUrl, apiUrl, onChange }: { c: MarketCopy; lang: string; side: string; agents: Agent[]; mcpUrl: string; apiUrl: string; onChange: () => void }) {
  const k = c.agent.keys;
  const [name, setName] = useState("");
  const [pub, setPub] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>{k.title}</h2>
      <p className="muted">{k.sub}</p>
      {agents.map((x) => (
        <div key={x.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", padding: "10px 0" }}>
          <span><b>{x.name}</b> <code className="muted">{x.key?.prefix}…</code> <small className="muted">{x.key?.lastUsedAt ? k.lastUsed.replace("{date}", fmt(x.key.lastUsedAt, lang)) : k.unused}</small></span>
          <button type="button" className="btn" onClick={async () => { await post(`/api/v1/market/agents/${x.id}`, { status: "ended", side }); onChange(); }}>{k.revoke}</button>
        </div>
      ))}
      {key ? (
        <div className="callout ai" style={{ display: "grid", gap: 8 }}>
          <b>{k.once}</b>
          <code style={{ overflowWrap: "anywhere" }}>{key}</code>
          <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={() => { void navigator.clipboard?.writeText(key); setCopied(true); }}>{copied ? k.copied : k.copy}</button></div>
          <small className="muted">{k.mcp}: <code>{mcpUrl}</code> · {k.api}: <code>{apiUrl}</code> · Authorization: Bearer {key.slice(0, 10)}…</small>
        </div>
      ) : (
        <form className="mk-key-form" onSubmit={async (e) => { e.preventDefault(); setState("busy"); const r = await post("/api/v1/market/keys", { side, name, public: pub, mission: "find", brief: name }); if (r?.ok) { setKey(((await r.json()) as { key: string }).key); setState("idle"); } else setState("error"); }}>
          <input aria-label={k.name} placeholder={k.namePh} required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          <label className="small"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /> {k.publicTick}</label>
          <button className="btn primary" disabled={state === "busy"}>{k.create}</button>
          {state === "error" && <span className="err" role="alert">{c.agent.error}</span>}
        </form>
      )}
    </section>
  );
}
