import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { partnerForUser } from "@/server/partners";
import { AgentPage } from "@/ui/market/agent-page";

// My agent (Javad 2026-12-25): the company's marketplace agent and the key for its own outside agent.
export default async function PortalAgent() {
  const { user, org, lang } = await requireCustomer();
  const db = getDb();
  const partner = await partnerForUser(db, user.id);
  return <AgentPage db={db} viewer={{ orgId: org.id, partnerId: partner?.id ?? null }} lang={lang} side="portal" home={org.country} />;
}
