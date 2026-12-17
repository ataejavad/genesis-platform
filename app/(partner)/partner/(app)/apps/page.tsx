import { appsCopy } from "@/config/apps-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { appsForPartner } from "@/server/custom-apps";
import { AppsGrid, RunsList } from "@/ui/portal/AppsCards";
import { PageHead } from "@/ui/Shell";

// Apps and tools for a supplier (Javad 2026-12-17): tools we give them to work with us, and the customer apps they
// build or run behind our name (project code only, their own admin link).
export default async function PartnerApps() {
  const { partner, lang } = await requirePartner();
  const a = appsCopy(lang);
  const { tools, runs } = await appsForPartner(getDb(), partner.id);
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={a.title.partner} sub={a.sub.partner} />
      {!tools.length && !runs.length && <div className="card muted">{a.none.partner}</div>}
      {tools.length > 0 && (<><h2>{a.partnerTools}</h2><AppsGrid apps={tools} lang={lang} /></>)}
      {runs.length > 0 && (<><h2>{a.partnerRuns}</h2><p className="muted small" style={{ marginTop: -8 }}>{a.partnerRunsSub}</p><RunsList runs={runs} lang={lang} /></>)}
    </main>
  );
}
