import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { markRead, roomForReader } from "@/server/rooms";
import { RoomView } from "@/ui/rooms/RoomView";

export default async function Room({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org, user, lang, viewingAs } = await requireCustomer();
  const db = getDb();
  const viewer = { side: "customer" as const, orgId: org.id, name: user.name };
  const view = await roomForReader(db, id, viewer, lang).catch(() => null);
  if (!view) notFound();
  if (!viewingAs) await markRead(db, id, viewer);
  return <main className="stack" style={{ maxWidth: 1240 }}><RoomView key={lang} initial={view} side="customer" lang={lang} base="/portal/rooms" /></main>;
}
