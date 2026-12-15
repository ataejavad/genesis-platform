import { partnerCopy } from "@/config/partner-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { personaPanel } from "@/server/brain";
import { todayFor } from "@/server/partners";
import { listThreads } from "@/server/portal";
import { TodayList } from "@/ui/partner/PartnerCards";
import { PortalChat } from "@/ui/portal/PortalChat";

// Home = the chat workspace (Claude-style since 2026-12-15): today's priorities sit in the empty state, then one
// conversation for work, files, contract and payments (Javad 2026-10-25: no hunting through the pages).
export default async function PartnerHome({ searchParams }: { searchParams: Promise<{ ask?: string }> }) {
  const sp = await searchParams;
  const { user, partner, lang } = await requirePartner();
  const db = getDb();
  const t = partnerCopy(lang);
  const [today, threads, panel] = await Promise.all([todayFor(db, partner.id), partner.orgId ? listThreads(db, partner.orgId, user.id) : [], partner.orgId ? personaPanel(db, partner.orgId, lang) : null]);
  return (
    <main className="ws-page">
      <PortalChat key={lang} kind="partner" t={t} lang={lang} name={partner.name.split(" ")[0]} threads={threads.map((x) => ({ id: x.id, title: x.title }))} waiting={today.length ? <div className="card pcard"><TodayList items={today.slice(0, 6)} t={t} lang={lang} /></div> : null} autoAsk={sp.ask} panel={panel ? { ...panel, href: "/partner/persona" } : undefined} />
    </main>
  );
}
