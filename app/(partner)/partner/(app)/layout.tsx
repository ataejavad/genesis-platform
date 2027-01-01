import { trustCopy } from "@/config/trust-copy";
import { RememberAccount } from "@/ui/shared/RememberAccount";
import { buyersCopy } from "@/config/buyers-copy";
import { buyersToAct } from "@/server/buyer-finder";
import { appsCopy } from "@/config/apps-copy";
import { partnerCopy } from "@/config/partner-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { roomCopy } from "@/config/room-copy";
import { unreadRooms } from "@/server/rooms";
import { waitingForMe } from "@/server/exchange";
import { newHits } from "@/server/market";
import { marketCopy } from "@/config/market-copy";
import { exchangeCopy } from "@/config/exchange-copy";
import { BRAND } from "@/mock/data";
import { offersFor, workFor } from "@/server/partners";
import { setLanguage } from "@/ui/partner/actions";
import { brainCopy } from "@/config/brain-copy";
import { salesLinkCopy } from "@/config/sales-link-copy";
import { AppShell } from "@/ui/portal/AppShell";

export const dynamic = "force-dynamic";

// Partner portal (doc 15 §6ب, step 6): home is the conversation, the rest are pages on the partner's own data.
export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const { user, partner, lang, viewingAs } = await requirePartner();
  const db = getDb();
  const t = partnerCopy(lang);
  const [offers, work, rooms, buyers, matches, hits] = await Promise.all([offersFor(db, partner.id), workFor(db, partner.id), unreadRooms(db, { side: "partner", partnerId: partner.id, name: user.name }), partner.orgId ? buyersToAct(db, partner.orgId) : 0, waitingForMe(db, { partnerId: partner.id }).catch(() => 0), newHits(db, { partnerId: partner.id }).catch(() => 0)]);
  const nav = [
    { href: "/partner", label: t.nav.home, icon: "💬" },
    { href: "/partner/matches", label: exchangeCopy(lang).matches.title, icon: "⇄", count: matches },
    { href: "/partner/agent", label: marketCopy(lang).agent.nav, icon: "📡", count: hits },
    { href: "/partner/rooms", label: roomCopy(lang).nav, icon: "🤝", count: rooms },
    { href: "/partner/offers", label: t.nav.offers, icon: "📥", count: offers.length },
    { href: "/partner/work", label: t.nav.work, icon: "🛠️", count: work.filter((w) => w.job.status === "assigned").length },
    { href: "/partner/buyers", label: buyersCopy(lang).nav, icon: "🎯", count: buyers },
    { href: "/partner/earnings", label: t.nav.earnings, icon: "💶" },
    { href: "/partner/level", label: t.nav.level, icon: "🏅" },
    { href: "/partner/trust", label: trustCopy(lang).nav, icon: "🛡️" },
    { href: "/partner/persona", label: brainCopy(lang).name, icon: "🧠" },
    { href: "/partner/apps", label: appsCopy(lang).title.partner, icon: "🧩" },
    { href: "/partner/link", label: salesLinkCopy(lang).nav, icon: "🔗" },
    { href: "/partner/services", label: t.nav.services, icon: "🧰" },
    { href: "/partner/profile", label: t.nav.profile, icon: "🗂️" },
    { href: "/partner/messages", label: t.nav.messages, icon: "✉️" },
  ];
  return (
    <AppShell door={t.door} nav={nav} brand={BRAND} company={partner.name} user={user.name} banner={viewingAs ? `Admin view: ${partner.name}` : null}
      lang={lang} langLabel={t.page.profile.languages} setLanguage={setLanguage} loginPath="/partner/login">
      {!viewingAs && <RememberAccount kind="partner" />}
      {children}
    </AppShell>
  );
}
