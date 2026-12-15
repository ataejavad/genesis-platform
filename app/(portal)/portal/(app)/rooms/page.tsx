import { roomCopy } from "@/config/room-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { missionsFor, roomsFor } from "@/server/rooms";
import { MissionList, RoomList } from "@/ui/rooms/Lists";

// Missions and rooms (Javad 2026-12-15: one platform, three modes): missions look for suppliers, rooms are where the
// company works with them. Two tabs, one place.
export default async function Rooms({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { org, user, lang } = await requireCustomer();
  const sp = await searchParams;
  const db = getDb();
  const t = roomCopy(lang);
  const [ms, rs] = await Promise.all([missionsFor(db, org.id), roomsFor(db, { side: "customer", orgId: org.id, name: user.name })]);
  const tab = sp.tab === "rooms" || (!sp.tab && !ms.length && rs.length) ? "rooms" : "missions";
  const unread = rs.reduce((s, r) => s + r.unread, 0);
  return (
    <main className="stack" style={{ maxWidth: 960 }}>
      <div className="row-between"><h1>🤝 {t.title}</h1><a className="btn" href="/portal?ask=mission">＋ {t.newMission}</a></div>
      <p className="muted">{t.sub}</p>
      <nav className="ptabs">
        <a className={tab === "missions" ? "on" : ""} href="?tab=missions">🎯 {t.tabs.missions} <span className="muted">{ms.length}</span></a>
        <a className={tab === "rooms" ? "on" : ""} href="?tab=rooms">💬 {t.tabs.rooms} <span className="muted">{rs.length}</span>{unread > 0 && <span className="badge ok">{t.unread.replace("{n}", String(unread))}</span>}</a>
      </nav>
      {tab === "missions" ? <MissionList list={ms} lang={lang} base="/portal/rooms" /> : <RoomList list={rs} lang={lang} base="/portal/rooms" side="customer" />}
    </main>
  );
}
