import { buyersCopy } from "@/config/buyers-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { buyersPage } from "@/server/buyer-finder";
import { BuyersPanel } from "@/ui/buyers/BuyersPanel";
import { PageHead } from "@/ui/Shell";

export const dynamic = "force-dynamic";

// New buyers for a supplier (Javad 2026-12-25): buyers outside the platform for its own business, under its own name.
export default async function PartnerBuyers() {
  const { user, partner, lang } = await requirePartner();
  const t = buyersCopy(lang);
  if (!partner.orgId) return <main><PageHead title={`🎯 ${t.title}`} sub={t.sub} /></main>;
  const page = await buyersPage(getDb(), { type: "user", id: user.id }, partner.orgId);
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={`🎯 ${t.title}`} sub={t.sub} />
      <BuyersPanel page={page} side="partner" lang={lang} />
    </main>
  );
}
