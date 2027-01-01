import { trustCopy } from "@/config/trust-copy";
import { RememberAccount } from "@/ui/shared/RememberAccount";
import { buyersCopy } from "@/config/buyers-copy";
import { buyersToAct } from "@/server/buyer-finder";
import { appsCopy } from "@/config/apps-copy";
import { sharingCopy } from "@/config/sharing-copy";
import { portalCopy } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { BRAND } from "@/mock/data";
import { listRequests, pendingApprovals } from "@/server/portal";
import { roomCopy } from "@/config/room-copy";
import { unreadRooms } from "@/server/rooms";
import { waitingForMe } from "@/server/exchange";
import { newHits } from "@/server/market";
import { marketCopy } from "@/config/market-copy";
import { exchangeCopy } from "@/config/exchange-copy";
import { setLanguage } from "@/ui/portal/actions";
import { AppShell } from "@/ui/portal/AppShell";

export const dynamic = "force-dynamic";

// Customer dashboard (doc 15 §6و): home is the conversation, the rest are pages on the customer's own data.
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { user, org, lang, viewingAs } = await requireCustomer();
  const db = getDb();
  const t = portalCopy(lang);
  const [waiting, requests, rooms, buyers, matches, hits] = await Promise.all([pendingApprovals(db, org.id), listRequests(db, org.id), unreadRooms(db, { side: "customer", orgId: org.id, name: user.name }), buyersToAct(db, org.id), waitingForMe(db, { orgId: org.id }).catch(() => 0), newHits(db, { orgId: org.id }).catch(() => 0)]);
  const nav = [
    { href: "/portal", label: t.nav.home, icon: "💬", count: waiting.length },
    { href: "/portal/matches", label: exchangeCopy(lang).matches.title, icon: "⇄", count: matches },
    { href: "/portal/agent", label: marketCopy(lang).agent.nav, icon: "📡", count: hits },
    { href: "/portal/rooms", label: roomCopy(lang).nav, icon: "🤝", count: rooms },
    { href: "/portal/buyers", label: buyersCopy(lang).nav, icon: "🎯", count: buyers },
    { href: "/portal/company", label: t.nav.company, icon: "🧠" },
    { href: "/portal/trust", label: trustCopy(lang).nav, icon: "🛡️" },
    { href: "/portal/results", label: t.nav.results, icon: "📈" },
    { href: "/portal/apps", label: appsCopy(lang).nav, icon: "🧩" },
    { href: "/portal/share", label: sharingCopy(lang).nav, icon: "🔗" },
    { href: "/portal/services", label: t.nav.services, icon: "✅" },
    { href: "/portal/requests", label: t.nav.requests, icon: "📨", count: requests.filter((r) => r.status !== "done").length },
    { href: "/portal/billing", label: t.nav.billing, icon: "🧾" },
    { href: "/portal/data", label: t.nav.data, icon: "🗂️" },
    { href: "/portal/settings", label: t.nav.settings, icon: "⚙️" },
  ];
  return (
    <AppShell door={t.door} nav={nav} brand={BRAND} company={org.name} user={user.name} banner={viewingAs ? t.viewingAs.replace("{company}", org.name) : null}
      lang={lang} langLabel={t.page.settings.lang} setLanguage={setLanguage} loginPath="/portal/login">
      {!viewingAs && <RememberAccount kind="client" />}
      {children}
    </AppShell>
  );
}
