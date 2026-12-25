import { buyersCopy } from "@/config/buyers-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { buyersPage } from "@/server/buyer-finder";
import { BuyersPanel } from "@/ui/buyers/BuyersPanel";
import { PageHead } from "@/ui/Shell";

export const dynamic = "force-dynamic";

// New buyers (Javad 2026-12-25): likely buyers outside the platform, why each one, and the first message ready to send.
export default async function PortalBuyers() {
  const { user, org, lang } = await requireCustomer();
  const t = buyersCopy(lang);
  const page = await buyersPage(getDb(), { type: "user", id: user.id }, org.id);
  return (
    <main className="stack" style={{ maxWidth: 1000 }}>
      <PageHead title={`🎯 ${t.title}`} sub={t.sub} />
      <BuyersPanel page={page} side="customer" lang={lang} />
    </main>
  );
}
