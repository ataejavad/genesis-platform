import { notInArray } from "drizzle-orm";
import { BUYER, BUYER_PRICE } from "@/config/buyer-finder";
import { getDb } from "@/db";
import { organizations } from "@/db/schema";
import { buyerSourcesStatus } from "@/providers/company-search";
import { buyerBoard, formatBuyerTypes } from "@/server/buyer-finder";
import { LEGAL_BASES, rulesFor } from "@/server/outreach-rules";
import { PageHead } from "@/ui/Shell";
import { addCompany, approve, autoSendAll, autoSendFor, contactFor, runFor, saveFor, sendBack, suggest, toggle } from "./actions";

export const dynamic = "force-dynamic";

const STEPS = ["suggested", "kept", "approved", "contacted", "replied", "meeting", "won", "lost", "dropped"];

/*
 * Cockpit › Buyer finder (Javad 2026-12-25): likely buyers outside the platform for companies on it, and for us. The
 * company keeps or drops each suggestion; our yes on the first message comes here (promise: 1 working day); then the
 * company sends it itself, or the system sends it (email / AI call) when the company chose it AND Javad's switch below is
 * on, and the buyer's country rules allow it.
 */
export default async function BuyersCockpit({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const sp = await searchParams;
  const db = getDb();
  const board = await buyerBoard(db);
  const withProfile = board.companies.map((c) => c.org.id);
  const others = await db.select({ id: organizations.id, name: organizations.name, kind: organizations.kind }).from(organizations).where(withProfile.length ? notInArray(organizations.id, withProfile) : undefined).orderBy(organizations.kind, organizations.name).limit(200);
  return (
    <main className="stack">
      <PageHead title="Buyer finder" crumbs="Cockpit › Customers" sub="Likely buyers outside the platform for a company on it (and for us): map + web + EU tenders + AI web search → reasons with sources → first message. Company keeps or drops → you approve the first message → the company sends it itself, or the system sends it where allowed." />
      {sp.error && <div className="callout bad" role="alert">{sp.error}</div>}
      {sp.done && <div className="callout ok" role="status">{sp.done}</div>}

      <div className="grid g2">
        <div className="card stack small" style={{ gap: 6 }}>
          <b>Sources</b>
          {buyerSourcesStatus().map((s) => (
            <div key={s.source} className="row" style={{ gap: 6 }}>
              <span className={`badge ${s.on ? "ok" : "gray"}`}>{s.on ? "on" : "off"}</span>
              <span className="grow">{({ maps: "Google Maps (Apify)", web: "Google web results (Apify)", tender: "EU public tenders (TED)", ai: "AI web search" } as Record<string, string>)[s.source]}</span>
              {!s.on && <span className="muted">{s.wanted ? `needs ${s.needs}` : "left out by COMPANY_SEARCH_SOURCES"}</span>}
            </div>
          ))}
        </div>
        <div className="card stack small" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 8 }}>
            <b className="grow">Sending by the system</b>
            <span className={`badge ${board.autoSendAll ? "ok" : "gray"}`}>{board.autoSendAll ? "ON" : "OFF"}</span>
          </div>
          <div className="muted">When ON, approved first messages of companies that chose it go out by email (EMAIL_PROVIDER, reply-to = the company) or AI call (VOICE_PROVIDER) every 10 min. Every send still passes the country rules: cold email / AI call switches per country in Outbound, a legal basis per buyer (below), the Registro check in Italy. LinkedIn is never automated. Note: Brevo forbids cold lists; a separate sending domain (~€25–40/month) is not bought.</div>
          <form action={autoSendAll}><input type="hidden" name="on" value={board.autoSendAll ? "0" : "1"} /><button className={`btn sm ${board.autoSendAll ? "" : "primary"}`}>{board.autoSendAll ? "Switch off" : "Switch on"}</button></form>
        </div>
      </div>

      <h2>First messages to approve ({board.waiting.length})</h2>
      {!board.waiting.length && <div className="card muted small">Nothing waits. When a company keeps a buyer, its first message lands here (Telegram tells you).</div>}
      {board.waiting.map(({ l, org }) => (
        <div className="card stack" key={l.id} style={{ gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            <b className="grow">{l.name}</b>
            <span className="badge gray">for {org}</span>
            <span className="badge info">score {l.score}</span>
            <span className="badge gray">{l.message.by}</span>
          </div>
          <div className="muted small">{[l.category, l.city ?? l.region, l.country].filter(Boolean).join(" · ")}{l.website && <> · <a href={l.website} target="_blank" rel="noreferrer">website</a></>}{l.mapsUrl && <> · <a href={l.mapsUrl} target="_blank" rel="noreferrer">map</a></>}</div>
          <ul className="small" style={{ margin: 0 }}>{l.reasons.map((r, i) => <li key={i}>{r.text}{r.source && <> · <a href={r.source} target="_blank" rel="noreferrer">source</a></>}</li>)}</ul>
          {l.message.fa && <p className="small muted" dir="rtl" style={{ margin: 0 }}>{l.message.fa}</p>}
          <form action={approve} className="stack small" style={{ gap: 6 }}>
            <input type="hidden" name="id" value={l.id} />
            <label>First message ({l.message.lang}), editable<textarea name="message" rows={4} defaultValue={l.message.local} /></label>
            <div className="muted">{l.channelNote}</div>
            <div><button className="btn primary sm">Approve: the company may send it</button></div>
          </form>
          <form action={sendBack} className="row small" style={{ gap: 6 }}>
            <input type="hidden" name="id" value={l.id} />
            <input name="note" placeholder="Note to the company (why not yet)" className="grow" />
            <button className="btn sm">Return to the company</button>
          </form>
        </div>
      ))}

      <h2>Approved, to be sent by the system ({board.toSend.length})</h2>
      {!board.toSend.length && <div className="card muted small">None. Appears when a company chose sending by the system and you approved its buyer.</div>}
      {board.toSend.map(({ l, org }) => (
        <form action={contactFor} className="card stack small" key={`send-${l.id}`} style={{ gap: 6 }}>
          <input type="hidden" name="id" value={l.id} />
          <div className="row" style={{ gap: 8 }}>
            <b className="grow">{l.name}</b>
            <span className="badge gray">for {org}</span>
            <span className="badge gray">{l.country}</span>
            <span className="badge gray">{l.source}</span>
          </div>
          {l.sendBlocked ? <div className="callout small">Waiting: {l.sendBlocked}</div> : <div className="muted">Goes out at the next run if the rules allow.</div>}
          <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "end" }}>
            <label>Buyer email<input name="email" type="email" defaultValue={l.email ?? ""} placeholder="info@…" /></label>
            <label>Legal basis<select name="legalBasis" defaultValue={l.legalBasis ?? ""} style={{ width: "auto" }}><option value="">none recorded</option>{LEGAL_BASES.map((b) => <option key={b} value={b}>{b}</option>)}</select></label>
            {rulesFor(l.country).rpo && l.phone && (
              <label>Registro check{l.rpoCheckedAt ? ` (${l.rpoCheckedAt.toISOString().slice(0, 10)}: ${l.rpoListed ? "listed" : "clear"})` : ""}<select name="rpo" defaultValue="" style={{ width: "auto" }}><option value="">no change</option><option value="clear">checked: not listed</option><option value="listed">checked: listed</option></select></label>
            )}
            <button className="btn sm">Save</button>
          </div>
          <div className="muted">Phone {l.phone ?? "none"} · {l.channelNote}</div>
        </form>
      ))}

      <h2>Companies ({board.companies.length})</h2>
      <div className="card small muted">
        Limits: {BUYER.maxPerRun} buyers a run, {BUYER.runsPerMonth} runs a company a month, AI reads the best {BUYER.aiReadTop} websites (agent buyer-finder in Agents: switch + budget). Price {BUYER_PRICE.confirmed ? "" : "(hypothesis, NOT confirmed)"}: €{BUYER_PRICE.setupEur} set-up, €{BUYER_PRICE.monthlyEur}/month, €{BUYER_PRICE.perHeldMeetingEur} per held meeting; nothing is billed yet.
      </div>
      <div className="table-wrap">
        <table className="table small">
          <thead><tr><th>Company</th><th>Profile</th><th>Search</th><th>Sends itself</th>{STEPS.map((s) => <th key={s}>{s}</th>)}<th>€ spent</th><th /></tr></thead>
          <tbody>
            {board.companies.map(({ p, org, counts, spentEur }) => (
              <tr key={p.id}>
                <td><b>{org.name}</b><div className="muted">{org.kind}{org.demo ? " · demo" : ""}</div></td>
                <td><span className={`badge ${p.status === "confirmed" ? "ok" : "gray"}`}>{p.status}</span><div className="muted">{p.builtBy}</div></td>
                <td>
                  <form action={toggle}><input type="hidden" name="orgId" value={org.id} /><input type="hidden" name="on" value={p.enabled ? "0" : "1"} /><button className={`btn sm ${p.enabled ? "" : "primary"}`}>{p.enabled ? "On · switch off" : "Switch on"}</button></form>
                </td>
                <td>
                  <form action={autoSendFor} className="stack" style={{ gap: 4 }}>
                    <input type="hidden" name="orgId" value={org.id} /><input type="hidden" name="on" value={p.autoSend ? "0" : "1"} />
                    <input name="replyTo" type="email" defaultValue={p.replyTo ?? ""} placeholder="reply-to email" style={{ minWidth: 140 }} />
                    <button className="btn sm">{p.autoSend ? "On · switch off" : "Off · switch on"}</button>
                  </form>
                </td>
                {STEPS.map((s) => <td key={s}>{counts[s] ?? 0}</td>)}
                <td>€{spentEur}</td>
                <td>{p.enabled && p.status === "confirmed" && <form action={runFor}><input type="hidden" name="orgId" value={org.id} /><button className="btn sm">Run now</button></form>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {board.companies.map(({ p, org }) => (
        <details className="card" key={`edit-${p.id}`}>
          <summary><b>{org.name}</b>: who buys from them ({p.buyerTypes.length} buyer kinds, {p.countries.join(", ")})</summary>
          <form action={saveFor} className="stack small" style={{ gap: 6, marginTop: 8 }}>
            <input type="hidden" name="orgId" value={org.id} />
            <label>What they sell (one per line)<textarea name="sells" rows={3} defaultValue={p.sells.join("\n")} /></label>
            <label>Buyer kinds (kind: search words, search words)<textarea name="buyerTypes" rows={4} defaultValue={formatBuyerTypes(p.buyerTypes)} /></label>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <label>Countries<input name="countries" defaultValue={p.countries.join(", ")} /></label>
              <label>Regions<input name="regions" defaultValue={p.regions.join(", ")} /></label>
              <label>Message language<input name="lang" defaultValue={p.lang} style={{ width: 60 }} /></label>
            </div>
            <label>Decision makers<input name="titles" defaultValue={p.titles.join(", ")} /></label>
            {p.avoid.length > 0 && <div className="muted">Never suggested again (company said wrong kind): {p.avoid.join(", ")}</div>}
            <div className="row" style={{ gap: 8 }}>
              <button className="btn primary sm" name="confirm" value="1">Save + confirm</button>
              <button className="btn sm" name="confirm" value="0">Save as draft</button>
            </div>
          </form>
          <form action={suggest} style={{ marginTop: 6 }}><input type="hidden" name="orgId" value={org.id} /><button className="btn sm ghost">✨ Suggest buyer kinds with AI (uses the free model)</button></form>
        </details>
      ))}

      <form action={addCompany} className="card row small" style={{ gap: 8 }}>
        <label className="grow">Start a buyer profile for a company (our own company = kind internal)
          <select name="orgId" required>{others.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.kind})</option>)}</select>
        </label>
        <button className="btn sm">Add</button>
      </form>
    </main>
  );
}
