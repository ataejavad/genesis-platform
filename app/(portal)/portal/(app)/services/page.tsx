import { portalCopy } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { listServices, nextStep } from "@/server/portal";
import Link from "next/link";
import { orderStatusCopy } from "@/config/order-status-copy";
import { customerOrders } from "@/server/projects";
import { NextCard, ServicesCard } from "@/ui/portal/Cards";
import { OrderLoop } from "@/ui/portal/OrderLoop";
import { customerLoop } from "@/server/order-loop";
import { RequestForm } from "@/ui/portal/RequestForm";
import { PageHead } from "@/ui/Shell";

export default async function PortalServices() {
  const { org, lang } = await requireCustomer();
  const db = getDb();
  const t = portalCopy(lang);
  const [services, next, loop, orders] = await Promise.all([listServices(db, org.id, lang), nextStep(db, org.id, lang), customerLoop(db, org.id), customerOrders(db, org.id, lang)]);
  // the order page (order loop 2026-12-26): running orders, and finished ones until they are rated or 30 days old
  const recent = Date.now() - 30 * 864e5;
  const shown = loop.filter((o) => !["completed", "monthly"].includes(o.stage) || !o.rated || (o.closedAt && o.closedAt.getTime() > recent));
  const wire = shown.map((o) => ({ ...o, startedAt: o.startedAt.toISOString(), dueAt: o.dueAt.toISOString(), closedAt: o.closedAt?.toISOString() ?? null, review: o.review ? { ...o.review, autoOn: o.review.autoOn?.toISOString() ?? null } : null }));
  const os = orderStatusCopy(lang);
  return (
    <main className="stack" style={{ maxWidth: 900 }}>
      <PageHead title={t.page.services.title} sub={t.page.services.sub} />
      {orders.length > 0 && (
        <section className="card stack">
          <h3 style={{ margin: 0 }}>🧾 {os.title}</h3>
          <div className="list">{orders.map((o) => (
            <div key={o.id} className="item" style={{ flexWrap: "wrap", gap: 8 }}>
              <b className="grow">{o.title}</b>
              <span className="muted small">{os[o.status]}</span>
              {o.status === "contract" && o.contractId && <Link className="btn sm primary" href={`/portal/contract/${o.contractId}`}>{os.sign}</Link>}
              {o.status === "signed" && <Link className="btn sm" href="/portal/billing">{os.pay}</Link>}
            </div>
          ))}</div>
        </section>
      )}
      {services.length ? <ServicesCard data={services} t={t} lang={lang} /> : <p className="muted">{t.r.servicesNone}</p>}
      <OrderLoop data={wire} lang={lang} />
      {next && (<><h2>🪜 {t.r.next}</h2><NextCard data={next} t={t} lang={lang} /></>)}
      <h2>{t.page.services.change}</h2>
      <RequestForm t={t} kinds={["change", "support"]} />
    </main>
  );
}
