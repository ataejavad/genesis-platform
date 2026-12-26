import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { AgentPage } from "@/ui/market/agent-page";

// My agent for a supplier (Javad 2026-12-25): its marketplace agent and the key for its own outside agent.
export default async function PartnerAgent() {
  const { partner, lang } = await requirePartner();
  return <AgentPage db={getDb()} viewer={{ partnerId: partner.id }} lang={lang} side="partner" home={partner.country} />;
}
