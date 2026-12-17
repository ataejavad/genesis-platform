import { appsCopy } from "@/config/apps-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { appsForOrg } from "@/server/custom-apps";
import { AppsGrid } from "@/ui/portal/AppsCards";
import { PageHead } from "@/ui/Shell";

// My apps (Javad 2026-12-17): dashboards, forms, software and white-label apps built or set up for this company.
export default async function PortalApps() {
  const { org, lang } = await requireCustomer();
  const a = appsCopy(lang);
  const apps = await appsForOrg(getDb(), org.id);
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={a.title.portal} sub={a.sub.portal} />
      {apps.length ? <AppsGrid apps={apps} lang={lang} chat="/portal" /> : <div className="card muted">{a.none.portal}</div>}
    </main>
  );
}
