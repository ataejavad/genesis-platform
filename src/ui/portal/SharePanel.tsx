"use client";

import { useState, useTransition } from "react";
import { NUM_LOCALE } from "@/config/portal-copy";
import { kindLabel, PLATFORM_KIND_LABEL, SHARE_DAYS, sharingCopy } from "@/config/sharing-copy";
import type { GrantView } from "@/server/sharing";
import { giveAccess, newLink, saveDocument, saveField, type ShareOut, type ShareState, stopAccess } from "./share-actions";

/*
 * One profile, shared with consent (2026-12-17). The same panel is the chat card (compact) and the portal page
 * (full, with the profile and documents). The company ticks what a provider may see and for how long; the provider
 * gets one private read-only link. Every opening is listed here; access stops with one click.
 */

const day = (iso: string, lang: string) => new Intl.DateTimeFormat(NUM_LOCALE[lang] ?? "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
const stamp = (iso: string, lang: string) => new Intl.DateTimeFormat(NUM_LOCALE[lang] ?? "en-GB", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
const docTone: Record<string, string> = { ok: "ok", expiring: "warn", expired: "bad", missing: "gray" };
type Link = { url: string; until: string; emailed: string | null };
type Run = (p: Promise<ShareOut>, then?: (l: Link | undefined) => void) => void;

export function SharePanel({ initial, lang, compact }: { initial: ShareState; lang: string; compact?: boolean }) {
  const c = sharingCopy(lang);
  const [home, setHome] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<Link | null>(null);
  const [pending, start] = useTransition();
  const run: Run = (p, then) =>
    start(async () => {
      const r = await p;
      if (r.ok) {
        setHome(r.home);
        setError(null);
        if (r.link) setLink(r.link);
        then?.(r.link);
      } else setError(r.error);
    });
  return (
    <div className="stack" style={{ gap: 12 }}>
      {link && <LinkBox link={link} lang={lang} onClose={() => setLink(null)} />}
      <Give home={home} lang={lang} run={run} pending={pending} />
      {error && <p className="small danger">{error}</p>}
      <div className="card wcard">
        <div className="wcard-head"><b>👁 {c.mine}</b></div>
        {home.grants.length ? home.grants.map((g) => <GrantRow key={g.id} g={g} lang={lang} run={run} pending={pending} />) : <p className="small muted">{c.none}</p>}
      </div>
      {!compact && <Profile home={home} lang={lang} run={run} pending={pending} />}
      <p className="small muted">🔒 {c.note}</p>
    </div>
  );
}

function LinkBox({ link, lang, onClose }: { link: Link; lang: string; onClose: () => void }) {
  const c = sharingCopy(lang);
  const [copied, setCopied] = useState(false);
  return (
    <div className="card wcard" role="status" style={{ borderColor: "var(--ok)" }}>
      <p className="small" style={{ margin: 0 }}>✅ {c.linkReady.replace("{d}", link.until ? day(link.until, lang) : "—")}{link.emailed ? ` ${c.linkSent.replace("{e}", link.emailed)}` : ""}</p>
      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        <input readOnly value={link.url} className="grow" aria-label="link" onFocus={(e) => e.currentTarget.select()} />
        <button className="btn sm primary" onClick={() => { void navigator.clipboard?.writeText(link.url); setCopied(true); }}>{copied ? c.copied : c.copy}</button>
        <button className="btn sm ghost" onClick={onClose} aria-label="close">✕</button>
      </div>
    </div>
  );
}

function Give({ home, lang, run, pending }: { home: ShareState; lang: string; run: Run; pending: boolean }) {
  const c = sharingCopy(lang);
  const [providerId, setProviderId] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("finance");
  const [purpose, setPurpose] = useState("");
  const [fields, setFields] = useState<string[]>([]);
  const [docs, setDocs] = useState<string[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [days, setDays] = useState<number>(30);
  const [email, setEmail] = useState("");
  const other = providerId === "other";
  const flip = (set: (f: (x: string[]) => string[]) => void, k: string) => set((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]));
  // picking a listed provider pre-ticks what it usually needs (never a person's data)
  const pick = (id: string) => {
    setProviderId(id);
    const p = home.providers.find((x) => x.id === id);
    if (p) {
      const personal = new Set(home.fields.filter((f) => f.personal).map((f) => f.key));
      setFields(p.fields.filter((f) => !personal.has(f)));
      setDocs(p.docs);
      setAreas(p.areas);
    }
  };
  const nothing = !fields.length && !docs.length && !files.length && !areas.length;
  const ready = (providerId && !other) || (other && name.trim().length >= 2);
  const reset = () => { setProviderId(""); setName(""); setPurpose(""); setFields([]); setDocs([]); setFiles([]); setAreas([]); setEmail(""); };
  const submit = () => run(giveAccess({ platformId: other ? undefined : providerId, providerName: other ? name : undefined, providerKind: kind as never, purpose, fields, docs, fileIds: files, areas, days, email }), (l) => { if (l) reset(); });
  return (
    <div className="card wcard stack" style={{ gap: 8 }}>
      <div className="wcard-head"><b>🔗 {c.give}</b></div>
      <label className="field small">{c.who}
        <select value={providerId} onChange={(e) => pick(e.target.value)}>
          <option value="">{c.pick}</option>
          {home.providers.map((p) => <option key={p.id} value={p.id}>{p.name} · {kindLabel(p.kind, lang)}</option>)}
          <option value="other">{c.other}</option>
        </select>
      </label>
      {other && (
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <input aria-label={c.otherName} placeholder={c.otherName} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <select aria-label={c.kind} value={kind} onChange={(e) => setKind(e.target.value)}>{Object.keys(PLATFORM_KIND_LABEL).map((k) => <option key={k} value={k}>{kindLabel(k, lang)}</option>)}</select>
        </div>
      )}
      {ready && (
        <>
          <label className="field small">{c.purpose}<input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={c.purposeHint} maxLength={300} /></label>
          <b className="small">{c.what}</b>
          <span className="small muted">{c.whatSub}</span>
          <Group title={c.fieldsH} items={home.fields.map((f) => ({ key: f.key, label: f.label, hint: f.value ?? "—", personal: f.personal }))} on={fields} flip={(k) => flip(setFields, k)} lang={lang} />
          <Group title={c.docsH} items={home.docs.map((d) => ({ key: d.key, label: d.label, hint: d.state === "missing" ? c.docMissing : d.validUntil ?? "✓" }))} on={docs} flip={(k) => flip(setDocs, k)} lang={lang} />
          {home.files.length ? <Group title={c.filesH} items={home.files.map((f) => ({ key: f.id, label: f.name, hint: day(f.at, lang) }))} on={files} flip={(k) => flip(setFiles, k)} lang={lang} /> : <p className="small muted">{c.filesH}: {c.noFiles}</p>}
          <Group title={c.areasH} items={home.areas.map((a) => ({ key: a.key, label: a.label }))} on={areas} flip={(k) => flip(setAreas, k)} lang={lang} />
          <div className="row small" style={{ gap: 6, flexWrap: "wrap" }}>
            <span>{c.days}</span>
            {SHARE_DAYS.map((d) => <button key={d} type="button" className={`chip${days === d ? " on" : ""}`} aria-pressed={days === d} onClick={() => setDays(d)}>{c.daysN.replace("{n}", String(d))}</button>)}
          </div>
          <label className="field small">{c.email}<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={c.emailHint} maxLength={200} /></label>
          <div><button className="btn primary sm" disabled={pending || nothing} onClick={submit}>{c.agree}</button></div>
        </>
      )}
    </div>
  );
}

function Group({ title, items, on, flip, lang }: { title: string; items: { key: string; label: string; hint?: string; personal?: boolean }[]; on: string[]; flip: (k: string) => void; lang: string }) {
  const c = sharingCopy(lang);
  return (
    <fieldset className="card" style={{ background: "var(--bg)", padding: 8 }}>
      <legend className="small"><b>{title}</b></legend>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "4px 16px" }}>
        {items.map((i) => (
          <label key={i.key} className="small" style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 400, cursor: "pointer", minWidth: 0 }}>
            <input type="checkbox" checked={on.includes(i.key)} onChange={() => flip(i.key)} style={{ width: "auto", flex: "none", margin: 0 }} />
            <span style={{ flex: "none" }}>{i.label}{i.personal && <em className="muted"> · {c.personal}</em>}</span>
            {i.hint && <span className="muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{i.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function GrantRow({ g, lang, run, pending }: { g: GrantView; lang: string; run: Run; pending: boolean }) {
  const c = sharingCopy(lang);
  const status = g.state === "active" ? c.until.replace("{d}", day(g.expiresAt, lang)) : g.state === "revoked" ? c.revoked.replace("{d}", day(g.endedAt ?? g.expiresAt, lang)) : c.expired.replace("{d}", day(g.expiresAt, lang));
  return (
    <div className="card" style={{ background: "var(--bg)", margin: "8px 0" }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <b>{g.provider.name}</b>
        <span className="muted small">{kindLabel(g.provider.kind, lang)}</span>
        <span className="spacer" />
        <span className={`badge ${g.state === "active" ? "ok" : "gray"}`}>{status}</span>
      </div>
      {g.purpose && <div className="small">{g.purpose}</div>}
      <div className="small muted">{c.shares.replace("{what}", g.what.join(" · "))}</div>
      <div className="small muted">{g.views ? c.opened.replace("{n}", String(g.views)).replace("{d}", stamp(g.lastViewedAt!, lang)) : c.never}</div>
      {g.log.length > 0 && (
        <details>
          <summary className="small">{c.log}</summary>
          <ul className="small" style={{ margin: "4px 0", paddingInlineStart: 18 }}>
            {g.log.map((l, i) => <li key={i}>{stamp(l.at, lang)} · {c.logWhat[l.what] ?? l.what}{l.detail && l.what === "file" ? `: ${l.detail}` : ""}</li>)}
          </ul>
        </details>
      )}
      {g.state === "active" && (
        <div className="row" style={{ gap: 6, marginTop: 6 }}>
          <button className="btn sm" disabled={pending} onClick={() => run(stopAccess(g.id))}>{c.revoke}</button>
          <button className="btn sm ghost" disabled={pending} onClick={() => run(newLink(g.id))}>{c.newLink}</button>
        </div>
      )}
    </div>
  );
}

function Profile({ home, lang, run, pending }: { home: ShareState; lang: string; run: Run; pending: boolean }) {
  const c = sharingCopy(lang);
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card stack" style={{ gap: 6 }}>
        <b>🏢 {c.profile}</b>
        <span className="small muted">{c.profileSub.replace("{n}", String(home.filled)).replace("{total}", String(home.fields.length))}</span>
        <ul className="wlist">{home.fields.map((f) => <EditRow key={f.key} k={f.key} label={f.label} value={f.value} personal={f.personal} lang={lang} run={run} pending={pending} />)}</ul>
      </div>
      <div className="card stack" style={{ gap: 6 }}>
        <b>📄 {c.docs}</b>
        <ul className="wlist">{home.docs.map((d) => <DocRow key={d.key} d={d} lang={lang} run={run} pending={pending} />)}</ul>
      </div>
    </div>
  );
}

function EditRow({ k, label, value, personal, lang, run, pending }: { k: string; label: string; value: string | null; personal: boolean; lang: string; run: Run; pending: boolean }) {
  const c = sharingCopy(lang);
  const [draft, setDraft] = useState(value ?? "");
  return (
    <li>
      <span className="small" style={{ minWidth: 150 }}>{label}{personal && <em className="muted"> · {c.personal}</em>}</span>
      <input className="grow" aria-label={label} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} />
      <button className="btn sm" disabled={pending || draft === (value ?? "")} onClick={() => run(saveField(k, draft))}>{c.save}</button>
    </li>
  );
}

function DocRow({ d, lang, run, pending }: { d: ShareState["docs"][number]; lang: string; run: Run; pending: boolean }) {
  const c = sharingCopy(lang);
  const [until, setUntil] = useState(d.validUntil ?? "");
  return (
    <li>
      <span className="grow small">{d.label}</span>
      <span className={`badge ${docTone[d.state]}`}>{d.state === "missing" ? c.docMissing : d.validUntil ? (d.state === "expired" ? c.docExpired : c.docValid).replace("{d}", day(d.validUntil, lang)) : "✓"}</span>
      <input type="date" aria-label={c.docDate} title={c.docDate} value={until} onChange={(e) => setUntil(e.target.value)} style={{ width: 150, flex: "none" }} />
      <button className="btn sm" disabled={pending} onClick={() => run(saveDocument(d.key, until))}>{c.docHave}</button>
    </li>
  );
}
