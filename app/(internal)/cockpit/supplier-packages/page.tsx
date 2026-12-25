import { SOLUTION_GROUPS } from "@/config/site-structure";
import { getDb } from "@/db";
import { liveOf } from "@/lib/catalog";
import { pick } from "@/mock/site";
import { getCatalog } from "@/server/catalog";
import { customerOfferingsMap, whiteLabelBoard } from "@/server/offerings";
import { PageHead } from "@/ui/Shell";
import { linkBoard } from "@/server/sales-links";
import { ROOM_FEE_PCT, SALES_LINK_FEE_PCT } from "@/config/delivery-seeds";
import { decide, stopLink } from "./actions";

export const dynamic = "force-dynamic";

const eur = (n: number | null) => (n ? `€${n.toLocaleString("en-GB")}` : "—");
const first = (r: Record<string, string>, lang: string) => r[lang] ?? Object.values(r)[0] ?? "";
const APQC: Record<string, string> = { "1.0": "Strategy", "2.0": "Products & services", "3.0": "Marketing & sales", "4.0": "Supply chain", "5.0": "Service delivery", "6.0": "Customer service", "7.0": "People", "8.0": "IT", "9.0": "Finance", "10.0": "Assets & maintenance", "11.0": "Risk & compliance", "12.0": "External relations", "13.0": "Capabilities", "?": "Not tagged" };

/*
 * Cockpit › Supplier packages (Javad 2026-12-17): suppliers turn their services into package cards with their Persona;
 * each confirmed card arrives here rewritten without the supplier's name, brand or contacts, priced with our share.
 * Our check publishes it under one of our solution groups (/market, solutions lists, API, MCP). Below: what our
 * customers offer, by process and industry, to see where their own processes can improve.
 */
export default async function SupplierPackages({ searchParams }: { searchParams: Promise<{ error?: string; item?: string }> }) {
  const sp = await searchParams;
  const db = getDb();
  const [board, map, cat, links] = await Promise.all([whiteLabelBoard(db), customerOfferingsMap(db), getCatalog(), linkBoard(db)]);
  const industries = liveOf(cat);
  return (
    <main className="stack">
      <PageHead title="Supplier packages" crumbs="Cockpit › Delivery" sub="Suppliers' packages from their Persona → white-label (no name, brand or contacts) → our check → listed under our solutions. Promise to suppliers: checked within 1 working day." />
      {sp.error && <div className="callout bad" role="alert">Not done: {sp.error}</div>}

      <h2>To check ({board.review.length})</h2>
      {!board.review.length && <div className="card muted small">Nothing waits. A supplier's confirmed package lands here.</div>}
      {board.review.map(({ item: it, offering: o, supplier, supplierCountry }) => (
        <div className="card stack" key={it.id} id={it.id} style={{ gap: 10, outline: sp.item === it.id ? "2px solid var(--bad)" : undefined }}>
          <div className="row" style={{ gap: 8 }}>
            <b className="grow">{first(it.name, it.lang)}</b>
            <span className="badge gray">{it.slug}</span>
            {it.note && <span className="badge warn">{it.note}</span>}
            {it.leaks.length > 0 ? <span className="badge warn">removed: {it.leaks.join(" · ")}</span> : <span className="badge ok">no brand found</span>}
          </div>
          <div className="grid g2" style={{ alignItems: "start" }}>
            <div className="stack small" style={{ gap: 4 }}>
              <b>Supplier&apos;s card (private)</b>
              <div>{supplier} · {supplierCountry} · language {o.lang}</div>
              <div><b>{o.title}</b></div>
              {o.includes.length > 0 && <ul style={{ margin: 0 }}>{o.includes.map((x) => <li key={x}>{x}</li>)}</ul>}
              {o.outcome && <div>→ {o.outcome}</div>}
              {o.forWhom && o.forWhom !== "–" && <div className="muted">For: {o.forWhom}</div>}
              <div>Supplier price: {eur(o.priceEur)} {o.priceModel} · {o.deliveryDays ?? "?"} days</div>
            </div>
            <form action={decide} className="stack small" style={{ gap: 6 }}>
              <b>What we publish (texts in {it.lang})</b>
              <input type="hidden" name="id" value={it.id} />
              <label>Name<input name="name" defaultValue={first(it.name, it.lang)} /></label>
              <label>Result for the customer<input name="outcome" defaultValue={first(it.outcome, it.lang)} /></label>
              <label>What is included (one per line)<textarea name="includes" rows={4} defaultValue={it.includes.map((x) => first(x, it.lang)).join("\n")} /></label>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <label>Group<select name="group" defaultValue={it.group}>{SOLUTION_GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name.en}</option>)}</select></label>
                <label>Icon<input name="icon" defaultValue={it.icon} style={{ width: 60 }} /></label>
                <label>Our price €<input name="priceEur" inputMode="numeric" defaultValue={it.priceEur || ""} style={{ width: 90 }} /></label>
                <label>Monthly €<input name="monthlyEur" inputMode="numeric" defaultValue={it.monthlyEur || ""} style={{ width: 90 }} /></label>
                <label>Days<input name="deliveryDays" inputMode="numeric" defaultValue={it.deliveryDays ?? ""} style={{ width: 70 }} /></label>
              </div>
              <fieldset className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                <legend>Industries (none ticked = every live industry)</legend>
                {industries.map((i) => <label key={i.slug} className="row" style={{ gap: 4 }}><input type="checkbox" name="industries" value={i.slug} defaultChecked={it.industries.includes(i.slug)} />{pick(i.name, "en")}</label>)}
                <input type="hidden" name="industries" value="" />
              </fieldset>
              <label>Countries (ISO, comma; empty = all)<input name="countries" defaultValue={it.countries.join(", ")} /></label>
              <label>Note to the supplier (when rejecting)<input name="note" /></label>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn" name="decision" value="live">Publish</button>
                <button className="btn ghost" name="decision" value="rejected">Reject</button>
              </div>
              <span className="muted">Publishing checks again that no name, link, email or phone of the supplier is left, and needs a price, days and a result.</span>
            </form>
          </div>
        </div>
      ))}

      <h2>Listed ({board.live.length})</h2>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Package</th><th>Group</th><th>Supplier (private)</th><th>Supplier price</th><th>Our price</th><th>Monthly</th><th>Margin</th><th /></tr></thead>
          <tbody>{board.live.map(({ item: it, offering: o, supplier }) => {
            const sale = it.monthlyEur || it.priceEur;
            const cost = o.priceEur ?? 0;
            return (
              <tr key={it.id}>
                <td><a href={`/en-gb/market/${it.slug}`} target="_blank" rel="noopener">{first(it.name, "en")}</a><div className="muted small">{it.slug} · {Object.keys(it.name).join("/")}</div></td>
                <td>{SOLUTION_GROUPS.find((g) => g.id === it.group)?.name.en ?? it.group}</td>
                <td>{supplier}</td>
                <td className="num">{eur(cost)} {o.priceModel}</td>
                <td className="num">{eur(it.priceEur)}</td>
                <td className="num">{eur(it.monthlyEur)}</td>
                <td className="num">{sale && cost ? `${Math.round(((sale - cost) / sale) * 100)}%` : "—"}</td>
                <td><form action={decide}><input type="hidden" name="id" value={it.id} /><button className="btn sm ghost" name="decision" value="hidden">Pause</button></form></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {board.other.length > 0 && <p className="small muted">Paused or rejected: {board.other.map((r) => `${first(r.item.name, r.item.lang)} (${r.item.status})`).join(" · ")}</p>}

      <h2 id="links">Suppliers&apos; sales links ({links.length})</h2>
      <p className="small muted">Each supplier&apos;s own link (/l/…) for the customers it brings itself: its name and its listed packages at its own price; we keep {SALES_LINK_FEE_PCT}% (normal share {ROOM_FEE_PCT}%). A link opens only for an active supplier with a signed framework agreement.</p>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Supplier</th><th>Link</th><th>Status</th><th>Packages</th><th>Opens</th><th>Orders</th><th>Signed</th><th>Value</th><th /></tr></thead>
          <tbody>{links.map((r) => (
            <tr key={r.link.id}>
              <td>{r.supplier}{r.demo && <span className="badge gray">demo</span>}{!r.signed && <div className="muted small">agreement not signed</div>}</td>
              <td><a href={r.url} target="_blank" rel="noopener" className="ltr">/l/{r.link.slug}</a></td>
              <td>{r.link.status}{r.link.note && <div className="muted small">{r.link.note}</div>}</td>
              <td className="num">{r.packages}</td>
              <td className="num">{r.link.visits}</td>
              <td className="num">{r.orders}</td>
              <td className="num">{r.won}</td>
              <td className="num">{eur(r.valueEur)}</td>
              <td>
                <form action={stopLink} className="row" style={{ gap: 4 }}>
                  <input type="hidden" name="id" value={r.link.id} />
                  {r.link.status === "stopped" ? <button className="btn sm ghost" name="to" value="active">Restart</button> : <><input name="note" placeholder="why" style={{ width: 110 }} /><button className="btn sm ghost" name="to" value="stopped">Stop</button></>}
                </form>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>

      <h2 id="customers">What our customers offer ({map.total} packages, {map.companies} companies)</h2>
      <p className="small muted">Customers&apos; own packages from their Persona, for analysis only (never listed): which processes they work in, so we see where our solutions fit their own process.</p>
      <div className="grid g3">
        <div className="card small"><b>By process</b><ul>{map.byProcess.map(([k, n]) => <li key={k}>{APQC[k] ?? k}: {n}</li>)}</ul></div>
        <div className="card small"><b>By industry</b><ul>{map.byIndustry.map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul></div>
        <div className="card small"><b>By country</b><ul>{map.byCountry.map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul></div>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Company</th><th>Package</th><th>Process</th><th>Our group that fits</th></tr></thead>
          <tbody>{map.rows.map((r) => (
            <tr key={r.id}>
              <td>{r.company}{r.demo && <span className="badge gray">demo</span>}<div className="muted small">{r.industry} · {r.country}</div></td>
              <td><b>{r.title}</b>{r.outcome && <div className="small">→ {r.outcome}</div>}{r.includes.length > 0 && <div className="muted small">{r.includes.join(" · ")}</div>}</td>
              <td>{APQC[r.process ?? "?"] ?? r.process}</td>
              <td>{SOLUTION_GROUPS.find((g) => g.id === r.group)?.name.en}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </main>
  );
}
