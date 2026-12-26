import { portalCopy } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { listServices, nextStep } from "@/server/portal";
import Link from "next/link";
import { orderStatusCopy } from "@/config/order-status-copy";
import { customerOrders, customerProjects } from "@/server/projects";
import { NextCard, ProjectsCard, ServicesCard } from "@/ui/portal/Cards";
import { RequestForm } from "@/ui/portal/RequestForm";
import { PageHead } from "@/ui/Shell";

export default async function PortalServices() {
  const { org, lang } = await requireCustomer();
  const db = getDb();
  const t = portalCopy(lang);
  const [services, next, projects, orders] = await Promise.all([listServices(db, org.id, lang), nextStep(db, org.id, lang), customerProjects(db, org.id), customerOrders(db, org.id, lang)]);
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
      {projects.some((p) => p.status !== "closed") && (<><h2>🚧 {t.r.projects}</h2><ProjectsCard data={projects.filter((p) => p.status !== "closed")} t={t} lang={lang} /></>)}
      {next && (<><h2>🪜 {t.r.next}</h2><NextCard data={next} t={t} lang={lang} /></>)}
      <h2>{t.page.services.change}</h2>
      <RequestForm t={t} kinds={["change", "support"]} />
    </main>
  );
}
