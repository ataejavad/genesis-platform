import { fill, salesLinkCopy } from "@/config/sales-link-copy";
import { fmtEur } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { linkForPartner, supplierShare } from "@/server/sales-links";
import { setMyLink } from "@/ui/partner/actions";
import { CopyLink } from "@/ui/partner/CopyLink";
import { PageHead } from "@/ui/Shell";

export const dynamic = "force-dynamic";

const first = (r: Record<string, string>, lang: string) => r[lang] ?? r.en ?? Object.values(r)[0] ?? "";

/**
 * Partner portal › Sales link (Javad 2026-12-25): the supplier's own link for its own customers, what is on it,
 * what waits for our check, what it brought, and a ready message to send. Pause / resume with one button.
 */
export default async function SalesLink() {
  const { user, partner, lang } = await requirePartner();
  const t = salesLinkCopy(lang);
  const v = await linkForPartner(getDb(), { type: "user", id: user.id }, partner.id);
  const st = v.link.status as keyof typeof t.status;
  const share = fill(t.shareText, { company: partner.name, url: v.url });
  return (
    <main className="stack" style={{ maxWidth: 860 }}>
      <PageHead title={t.title} sub={t.sub} />
      <div className="card stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <code className="grow ltr" style={{ fontSize: 15 }}>{v.url}</code>
          <span className={`badge ${st === "active" ? "ok" : "warn"}`}>{t.status[st]}</span>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <CopyLink value={v.url} label={t.copy} done={t.copied} />
          {st === "active" && v.signed && <a className="btn sm" href={v.url} target="_blank" rel="noopener">{t.open}</a>}
          {st !== "stopped" && (
            <form action={setMyLink}>
              <input type="hidden" name="to" value={st === "active" ? "paused" : "active"} />
              <button className="btn sm">{st === "active" ? t.pause : t.resume}</button>
            </form>
          )}
        </div>
        {st === "stopped" && <div className="callout warn">{fill(t.stopped, { note: v.link.note ?? "" })}</div>}
        {!v.signed && <div className="callout warn">{t.notSigned}</div>}
        <div className="muted small">{fill(t.money, { pct: v.feePct, normal: v.normalPct })}</div>
      </div>

      <div className="grid g4">
        <div className="card"><div className="muted small">{t.stats.visits}</div><b style={{ fontSize: 22 }}>{v.visits}</b></div>
        <div className="card"><div className="muted small">{t.stats.orders}</div><b style={{ fontSize: 22 }}>{v.orders}</b></div>
        <div className="card"><div className="muted small">{t.stats.won}</div><b style={{ fontSize: 22 }}>{v.won}</b></div>
        <div className="card"><div className="muted small">{t.stats.value}</div><b style={{ fontSize: 22 }}>{fmtEur(v.valueEur, lang)}</b></div>
      </div>

      <div className="card stack" style={{ gap: 8 }}>
        <h3 style={{ margin: 0 }}>{t.shown} ({v.shown.length})</h3>
        {!v.shown.length && <div className="muted small">{t.shownEmpty}</div>}
        {v.shown.map(({ item, terms }) => {
          const price = terms.monthlyEur || terms.priceEur;
          const per = terms.monthlyEur ? ` / ${t.month}` : "";
          return (
            <div key={item.id} className="item row" style={{ gap: 8 }}>
              <span aria-hidden>{item.icon}</span>
              <b className="grow">{first(item.name, lang)}</b>
              <span className="muted small">{fill(t.pays, { price: `${fmtEur(price, lang)}${per}`, you: `${fmtEur(supplierShare(price, v.feePct), lang)}${per}` })}</span>
            </div>
          );
        })}
      </div>

      {v.waiting.length > 0 && (
        <div className="card stack" style={{ gap: 6 }}>
          <h3 style={{ margin: 0 }}>{t.waiting}</h3>
          {v.waiting.map((w, i) => <div key={i} className="small">{w.title} · <span className="muted">{t.wait[w.status as keyof typeof t.wait]}{w.note ? `: ${w.note}` : ""}</span></div>)}
        </div>
      )}

      <div className="card stack" style={{ gap: 8 }}>
        <h3 style={{ margin: 0 }}>{t.share}</h3>
        <p className="small" style={{ margin: 0 }}>{share}</p>
        <div><CopyLink value={share} label={t.copyText} done={t.copied} /></div>
      </div>
    </main>
  );
}
