import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { missions, organizations } from "@/db/schema";
import { heldQueue, roomsFor, suggestSuppliers } from "@/server/rooms";
import { decideMessage, inviteForMission } from "@/ui/rooms/actions";
import { RoomList } from "@/ui/rooms/Lists";
import { PageHead } from "@/ui/Shell";

const RISK_TONE: Record<string, string> = { contact: "bad", bypass: "bad", complaint: "bad", price: "warn", commitment: "warn", limit: "warn" };

// Missions and rooms, our side (Javad 2026-12-15): the filter's held messages (promise: decided within 4 working
// hours), missions that still need suppliers, and every room (we can write in any of them as Legend Partner).
export default async function CockpitRooms() {
  const db = getDb();
  const [held, open, rooms] = await Promise.all([
    heldQueue(db),
    db.select().from(missions).where(inArray(missions.status, ["submitted", "working"])).orderBy(desc(missions.createdAt)),
    roomsFor(db, { side: "us", name: "us" }),
  ]);
  const orgs = open.length ? await db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(inArray(organizations.id, open.map((m) => m.orgId))) : [];
  const picks = await Promise.all(open.map((m) => suggestSuppliers(db, m.id)));
  return (
    <main>
      <PageHead title="Missions & rooms" crumbs="Cockpit › Delivery" sub="One place where customers and suppliers work together. The filter holds contacts, prices, dates, complaints and attempts to go around us: release (as is or edited) or stop each one within 4 working hours. Choosing, signing and paying stay the customer's own buttons." />

      <h2>Held by the filter <span className="badge">{held.length}</span></h2>
      {!held.length && <p className="muted">Nothing waiting.</p>}
      <div className="stack">
        {held.map(({ m, room, offer, alias, partnerName }) => (
          <form key={m.id} action={decideMessage} className="card stack" style={{ gap: 8 }}>
            <input type="hidden" name="id" value={m.id} />
            <div className="row-between">
              <b><a href={`/cockpit/rooms/${room.id}`}>{room.title}</a> · {m.side === "partner" ? `${alias ? `Supplier ${alias} · ` : ""}${partnerName ?? "supplier"}` : m.side === "customer" ? `Customer ${room.customerCode ?? ""}` : m.side}{m.authorKind !== "person" ? ` (${m.authorKind})` : ""}</b>
              <span>{m.risk.map((r) => <span key={r} className={`badge ${RISK_TONE[r] ?? ""}`} style={{ marginInlineStart: 4 }}>{r}</span>)} <span className="muted small">{m.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span></span>
            </div>
            {offer && <div><b>Offer €{offer.priceEur}</b> · {offer.basis} · {offer.days} days</div>}
            {m.parts.some((p) => p.kind === "file") && <div>📄 <a href={`/api/rooms/files/${m.id}`} target="_blank" rel="noopener">Open the file</a> <span className="muted small">(check it for contacts and names before releasing; the reader can ask for a translated copy)</span></div>}
            <div className="small"><span className="muted">Original:</span> {m.body}</div>
            <label className="small">What the other side will read (edit if needed)
              <textarea name="shown" rows={2} defaultValue={m.shown.replaceAll("⟦contact⟧", "[contact hidden]").replaceAll("⟦name⟧", "[name hidden]")} />
            </label>
            <input name="note" placeholder="Note to the author if you stop it (optional)" />
            <div className="row" style={{ gap: 8 }}>
              <button className="btn ok" name="decision" value="release">Release</button>
              <button className="btn" name="decision" value="reject">Stop</button>
            </div>
          </form>
        ))}
      </div>

      <h2 style={{ marginTop: 24 }}>Missions that need suppliers <span className="badge">{open.length}</span></h2>
      {!open.length && <p className="muted">None.</p>}
      <div className="stack">
        {open.map((m, i) => (
          <form key={m.id} action={inviteForMission} className="card stack" style={{ gap: 8 }}>
            <input type="hidden" name="missionId" value={m.id} />
            <div className="row-between"><b>🎯 {m.title}</b><span className="badge">{m.status}</span></div>
            <div className="small muted">{orgs.find((o) => o.id === m.orgId)?.name} · {m.maxPriceEur != null ? `up to €${m.maxPriceEur}` : "no price limit"}{m.byDate ? ` · by ${m.byDate.toISOString().slice(0, 10)}` : ""}</div>
            <p className="small">{m.need}</p>
            {picks[i].length ? (
              <div className="stack" style={{ gap: 4 }}>
                {picks[i].slice(0, 8).map((p) => (
                  <label key={p.partner.id} className="small"><input type="checkbox" name="partnerId" value={p.partner.id} /> {p.partner.name} · fit {p.fit} · {p.why.join(", ")}</label>
                ))}
                <button className="btn sm">Invite selected</button>
              </div>
            ) : <p className="small muted">No active supplier matches these words yet: recruit one (Partners) or invite by hand later.</p>}
          </form>
        ))}
      </div>

      <h2 style={{ marginTop: 24 }}>All rooms</h2>
      <RoomList list={rooms} lang="en" base="/cockpit/rooms" side="us" />
    </main>
  );
}
