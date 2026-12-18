import { getDb } from "@/db";
import { INVESTOR_KINDS } from "@/lib/investor-kinds";
import { investorBoard, listInvestorInterests } from "@/server/investors";
import { PageHead } from "@/ui/Shell";
import { answered, close, forget } from "./actions";

export const dynamic = "force-dynamic";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const KIND: Record<string, string> = { strategic: "Strategic partner", angel: "Private investor", fund: "Fund / corporate", crowd: "Crowdfunding list" };
const STATUS: Record<string, string> = { new: "warn", answered: "ok", closed: "gray" };

// Investors page, phase A (Javad 2026-12-17/18): interest only, no offer. Promise: a personal answer within two
// working days (ops-watch flags it after that). Documents only after a call and an NDA, never from the site.
export default async function InvestorsCockpit() {
  const db = getDb();
  const [rows, board] = await Promise.all([listInvestorInterests(db), investorBoard(db)]);
  const now = new Date();
  const late = rows.filter((r) => !r.answeredAt && r.dueAt < now).length;
  return (
    <main>
      <PageHead title="Investors" crumbs="Cockpit › Money & legal" sub="People and companies who registered interest on /investors. Answer personally within two working days (email or call), share documents only after a call and an NDA, then mark it answered with a note. Nothing on the site is an offer: no amounts, prices or shares until the company is registered and a lawyer has checked the next phase." />
      <section className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card stat"><div className="label">Waiting for your answer</div><div className="value">{board.open}</div><div className="muted small">{late} past 2 working days</div></div>
        {INVESTOR_KINDS.slice(0, 3).map((k) => <div key={k} className="card stat"><div className="label">{KIND[k]}</div><div className="value">{board.by[k]}</div></div>)}
      </section>
      <section className="card">
        <b>Interest ({board.total}, demo entries hidden from the counts) · crowdfunding list {board.by.crowd}</b>
        {rows.length ? (
          <div style={{ display: "grid", gap: 12, marginTop: 10 }}>
            {rows.map((r) => (
              <div key={r.id} className="card" style={{ boxShadow: "none" }}>
                <div className="row small" style={{ gap: 8, flexWrap: "wrap" }}>
                  <span className={`badge ${STATUS[r.status] ?? "gray"}`}>{r.status}</span>
                  <b>{KIND[r.kind] ?? r.kind}</b>
                  <span>{r.name ?? "(forgotten)"}{r.company ? ` · ${r.company}` : ""}</span>
                  {r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}
                  <span className="muted">{r.country} · {r.locale} · {when(r.createdAt)}{!r.answeredAt ? ` · due ${when(r.dueAt)}` : ""}</span>
                  {r.demo && <span className="badge gray">demo</span>}
                </div>
                {r.message && <p className="small" style={{ whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{r.message}</p>}
                {r.note && <p className="small muted" style={{ margin: "8px 0 0" }}>Our note: {r.note}</p>}
                {r.email && (
                  <form action={forget} style={{ float: "right" }}>
                    <input type="hidden" name="id" value={r.id} />
                    <button className="btn sm" title="GDPR erasure on request: removes name, email and text">Delete personal data</button>
                  </form>
                )}
                {r.status !== "closed" && (
                  <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    {!r.answeredAt && (
                      <form action={answered} className="row" style={{ gap: 6, flex: 1 }}>
                        <input type="hidden" name="id" value={r.id} />
                        <input name="note" placeholder="What you answered or agreed (optional)" style={{ flex: 1, minWidth: 220 }} />
                        <button className="btn sm primary">Mark answered</button>
                      </form>
                    )}
                    <form action={close}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="btn sm">Close</button>
                    </form>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : <p className="muted small">Nobody yet. The page is /{"{locale}"}/investors (footer link under Company).</p>}
      </section>
    </main>
  );
}
