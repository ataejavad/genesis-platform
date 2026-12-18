import { trustCopy } from "@/config/trust-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { trustPage } from "@/server/trust";
import { PageHead } from "@/ui/Shell";
import { TrustPanel } from "@/ui/trust/TrustPanel";

// Trust hub (Javad 2026-12-17): the company checks itself once; partners and buyers see the badge, not the documents.
export default async function PortalTrust() {
  const { org, lang } = await requireCustomer();
  const t = trustCopy(lang);
  const page = await trustPage(getDb(), { orgId: org.id });
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={t.title} sub={t.sub} />
      <TrustPanel page={page} side="customer" lang={lang} />
    </main>
  );
}
