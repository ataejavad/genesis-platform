import { payCopy } from "@/config/pay-copy";
import { NUM_LOCALE, portalDir } from "@/config/portal-copy";
import { getDb } from "@/db";
import { checkPayToken, payPage } from "@/server/payments";
import { moneyCopy } from "@/config/money-copy";
import { paymentsFromEnv } from "@/providers/payments";
import { qrSvg } from "@/server/finance";

export const dynamic = "force-dynamic";

const money = (n: number, lang: string) => new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB", { style: "currency", currency: "EUR" }).format(n);
const UUID = /^[0-9a-f-]{36}$/;

// The pay page of one payment request (Javad 2026-12-26: small amounts online, no trip to the bank). Opened from the
// email, the chat card, Billing or the order screen with a signed link; the button goes to the provider's page.
export default async function PayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string; done?: string; err?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const d = UUID.test(id) && checkPayToken("i", id, q.s) ? await payPage(getDb(), id) : null;
  if (!d) return <Shell lang="en"><div className="card">{payCopy("en").bad}<br /><span className="muted small">{payCopy("it").bad}</span></div></Shell>;
  const { invoice: i, lang, company: co, offer } = d;
  const brand = process.env.SITE_NAME || "Legend Partner";
  const t = payCopy(lang);
  const amount = money(i.totalEur, lang);
  const paid = i.status === "paid" || i.status === "issued";
  const bank = co?.iban ? t.transfer.replace("{holder}", co.legalName ?? "").replace("{iban}", co.iban.replace(/(.{4})/g, "$1 ").trim()).replace("{reference}", i.reference) : null;

  if (paid) return <Shell brand={brand} lang={lang}><div className="card stack"><h2 style={{ margin: 0 }}>✓ {t.paid}</h2><p className="muted" style={{ margin: 0 }}>{t.paidSub}</p><a className="btn primary" href="/portal/billing">{t.area}</a></div></Shell>;
  if (q.done) return <Shell brand={brand} lang={lang} refresh><div className="card stack"><h2 style={{ margin: 0 }}>{t.processing}</h2><p className="muted small" style={{ margin: 0 }}>{i.title} · {amount}</p></div></Shell>;
  if (i.status !== "requested") return <Shell brand={brand} lang={lang}><div className="card">{t.closed}</div></Shell>;
  // bank transfer from the phone: the same QR code as in Billing (shown when online payment is off or over the limit)
  const qrPayload = co?.iban && !offer.canPay ? (await paymentsFromEnv().howToPay(co, i)).qrPayload : null;
  const qr = qrPayload ? await qrSvg(qrPayload) : null;

  return (
    <Shell brand={brand} lang={lang}>
      <div className="card stack" style={{ gap: 12 }}>
        <h2 style={{ margin: 0 }}>{t.title}</h2>
        <div className="small stack" style={{ gap: 2 }}>
          <span>{t.for}: <b>{i.title}</b></span>
          <span>{t.amount}: <b className="num">{amount}</b>{i.vatEur > 0 && <span className="muted"> ({money(i.netEur, lang)} + {i.vatRate}%)</span>}</span>
          <span>{t.reference}: <b className="ltr">{i.reference}</b></span>
        </div>
        {q.err && <div className="callout small" role="alert">{t.error}</div>}
        {offer.canPay ? (
          <form method="post" action={`/pay/${i.id}/go`} className="stack" style={{ gap: 10 }}>
            <input type="hidden" name="s" value={q.s} />
            {/* explicit, unticked consent before a card is kept for later charges (card network rules) */}
            <label className="small" style={{ display: "flex", flexWrap: "nowrap", alignItems: "flex-start", gap: 10, cursor: "pointer" }}><input type="checkbox" name="save" style={{ width: 18, height: 18, flex: "0 0 auto", marginTop: 2 }} /> <span>{t.save}</span></label>
            <button className="btn primary" style={{ fontSize: 17, padding: "12px 18px" }}>{t.pay.replace("{amount}", amount)}</button>
            <p className="muted small" style={{ margin: 0 }}>🔒 {t.methods}</p>
            {offer.testMode && <p className="small" style={{ margin: 0, color: "var(--warn)" }}>{t.test}</p>}
          </form>
        ) : (
          <p className="small" style={{ margin: 0 }}><b>{t.over}</b></p>
        )}
        {bank && (offer.canPay ? <details className="small"><summary className="muted">{t.bank}</summary><p style={{ margin: "6px 0 0" }}>{bank}</p></details> : <p className="small" style={{ margin: 0 }}>{bank}</p>)}
        {qr && <figure style={{ margin: 0, width: 170, textAlign: "center" }}><div style={{ width: 170, background: "#fff", padding: 4, borderRadius: 8 }} dangerouslySetInnerHTML={{ __html: qr }} /><figcaption className="muted" style={{ fontSize: 11.5 }}>{moneyCopy(lang).billing.scan}</figcaption></figure>}
      </div>
    </Shell>
  );
}

function Shell({ lang, children, refresh, brand }: { lang: string; children: React.ReactNode; refresh?: boolean; brand?: string }) {
  return (
    <main dir={portalDir(lang)} lang={lang} className="stack" style={{ maxWidth: 560, margin: "48px auto", padding: 16 }}>
      {refresh && <meta httpEquiv="refresh" content="4" />}
      {brand && <div className="row" style={{ gap: 8, alignItems: "center" }}><img src="/icon.svg" alt="" width={28} height={28} /><b>{brand}</b></div>}
      {children}
    </main>
  );
}
