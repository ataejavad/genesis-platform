import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { partnerForUser } from "@/server/partners";
import { AgentPage } from "@/ui/market/agent-page";
import { buyKeys, webhookLog } from "@/server/agent-buy";
import { BuyKeys } from "@/ui/portal/AgentBuy";

// My agent (Javad 2026-12-25): the company's marketplace agent and the key for its own outside agent.
export default async function PortalAgent() {
  const { user, org, lang } = await requireCustomer();
  const db = getDb();
  const partner = await partnerForUser(db, user.id);
  // order loop C (2026-12-26): a key for an outside agent that buys for the company (every order confirmed by a person)
  const [keys, log] = await Promise.all([buyKeys(db, org.id), webhookLog(db, org.id)]);
  return (
    <>
      <AgentPage db={db} viewer={{ orgId: org.id, partnerId: partner?.id ?? null }} lang={lang} side="portal" home={org.country} />
      <div style={{ marginTop: 18 }}>
        <BuyKeys lang={lang} keys={keys.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, perOrderEur: k.perOrderEur, perMonthEur: k.perMonthEur, webhookUrl: k.webhookUrl, revoked: !!k.revokedAt }))} log={log.map((l) => ({ id: l.id, type: l.type, status: l.status, at: l.createdAt.toISOString(), error: l.lastError }))} />
      </div>
    </>
  );
}
