import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { invitesFor } from "@/server/guests";
import { roomForReader } from "@/server/rooms";
import { RoomView } from "@/ui/rooms/RoomView";

// A room as our team sees it: real names, what each side wrote and read, held messages; we write as Legend Partner.
// Outside people invited by link (guest entry) are listed under the room with where their contact came from.
export default async function CockpitRoom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin();
  const db = getDb();
  const view = await roomForReader(db, id, { side: "us", name: admin.name }, "en").catch(() => null);
  if (!view) notFound();
  const guests = await invitesFor(db, id, "us");
  return (
    <main>
      <RoomView initial={view} side="us" lang="en" base="/cockpit/rooms" />
      {guests.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>Outside people invited by link</h3>
          <table className="table small">
            <thead><tr><th>Person</th><th>Invited by</th><th>Status</th><th>When</th></tr></thead>
            <tbody>{guests.map((g) => <tr key={g.id}><td>{g.name || "(wiped)"}{g.company ? ` · ${g.company}` : ""}</td><td>{g.source === "company" ? "the company" : g.source === "sourcing" ? "us, after a call" : "our team"}</td><td><span className="badge">{g.status}{g.letter ? ` · Supplier ${g.letter}` : ""}</span></td><td>{g.at.slice(0, 16).replace("T", " ")}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </main>
  );
}
