import { trustCopy } from "@/config/trust-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { trustPage } from "@/server/trust";
import { PageHead } from "@/ui/Shell";
import { TrustPanel } from "@/ui/trust/TrustPanel";

// Trust hub (Javad 2026-12-17): a supplier checks itself once; companies in its rooms see level and score, never its name.
export default async function PartnerTrust() {
  const { partner, lang } = await requirePartner();
  const t = trustCopy(lang);
  const page = await trustPage(getDb(), { partnerId: partner.id });
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={t.title} sub={t.sub} />
      <TrustPanel page={page} side="partner" lang={lang} />
    </main>
  );
}
