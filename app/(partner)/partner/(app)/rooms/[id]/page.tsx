import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { markRead, roomView } from "@/server/rooms";
import { RoomView } from "@/ui/rooms/RoomView";

export default async function PartnerRoom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { partner, user, lang, viewingAs } = await requirePartner();
  const db = getDb();
  const viewer = { side: "partner" as const, partnerId: partner.id, name: user.name };
  const view = await roomView(db, id, viewer).catch(() => null);
  if (!view) notFound();
  if (!viewingAs) await markRead(db, id, viewer);
  return <main className="stack" style={{ maxWidth: 1240 }}><RoomView key={lang} initial={view} side="partner" lang={lang} base="/partner/rooms" /></main>;
}
