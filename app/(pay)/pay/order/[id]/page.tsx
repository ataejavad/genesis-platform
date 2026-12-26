import { redirect } from "next/navigation";
import { payCopy } from "@/config/pay-copy";
import { portalDir } from "@/config/portal-copy";
import { getDb } from "@/db";
import { checkPayToken, invoiceForOrder, payLink } from "@/server/payments";

export const dynamic = "force-dynamic";

// "Pay now" on the order screen: a direct-purchase order gets its payment request at once, then its pay page.
export default async function OrderPay({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string; lang?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const lang = (q.lang ?? "en").slice(0, 2);
  const t = payCopy(lang);
  const ok = /^[0-9a-f-]{36}$/.test(id) && checkPayToken("o", id, q.s);
  const r = ok ? await invoiceForOrder(getDb(), id) : null;
  if (r?.invoiceId) redirect(payLink(r.invoiceId).replace(/^https?:\/\/[^/]+/, ""));
  const msg = !r ? t.bad : r.orderStatus === "contract" || r.orderStatus === "new" ? t.contract : t.wait;
  return (
    <main dir={portalDir(lang)} className="stack" style={{ maxWidth: 560, margin: "48px auto", padding: 16 }}>
      {r && r.orderStatus === "signed" && <meta httpEquiv="refresh" content="5" />}
      <div className="card stack">{msg}{r && <a className="btn" href="/portal/services">{t.area}</a>}</div>
    </main>
  );
}
