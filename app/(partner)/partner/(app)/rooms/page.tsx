import { roomCopy } from "@/config/room-copy";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { roomsFor } from "@/server/rooms";
import { RoomList } from "@/ui/rooms/Lists";

// A supplier's requests (from missions, without the company's name) and project rooms.
export default async function PartnerRooms() {
  const { partner, user, lang } = await requirePartner();
  const t = roomCopy(lang);
  const rs = await roomsFor(getDb(), { side: "partner", partnerId: partner.id, name: user.name });
  return (
    <main className="stack" style={{ maxWidth: 960 }}>
      <h1>🤝 {t.nav}</h1>
      <p className="muted">{t.partnerSub}</p>
      <RoomList list={rs} lang={lang} base="/partner/rooms" side="partner" />
    </main>
  );
}
