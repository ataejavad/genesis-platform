import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { roomView } from "@/server/rooms";
import { RoomView } from "@/ui/rooms/RoomView";

// A room as our team sees it: real names, what each side wrote and read, held messages; we write as Legend Partner.
export default async function CockpitRoom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin();
  const view = await roomView(getDb(), id, { side: "us", name: admin.name }).catch(() => null);
  if (!view) notFound();
  return <main><RoomView initial={view} side="us" lang="en" base="/cockpit/rooms" /></main>;
}
