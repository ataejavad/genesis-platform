import { Fragment } from "react";
import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { missions, organizations } from "@/db/schema";
import { heldQueue, roomsFor, suggestSuppliers } from "@/server/rooms";
import { leadsFor, SOURCING } from "@/server/sourcing";
import { rulesFor } from "@/server/outreach-rules";
import { contactedSourcing, decideMessage, decideSourcing, inviteForMission, inviteOutside, searchOutside } from "@/ui/rooms/actions";
import { inviteLink } from "@/server/guests";
import { RoomList } from "@/ui/rooms/Lists";
import { PageHead } from "@/ui/Shell";

const RISK_TONE: Record<string, string> = { contact: "bad", bypass: "bad", complaint: "bad", price: "warn", commitment: "warn", limit: "warn" };

// Missions and rooms, our side (Javad 2026-12-15): the filter's held messages (promise: decided within 4 working
// hours), missions that still need suppliers, and every room (we can write in any of them as Legend Partner).
const GUEST_LANG_NAMES = [["it", "Italian"], ["de", "German"], ["en", "English"], ["fa", "Persian"]] as const;

export default async function CockpitRooms({ searchParams }: { searchParams: Promise<{ guestLink?: string; guestError?: string; guestSent?: string }> }) {
  const sp = await searchParams;
  const db = getDb();
  const [held, open, rooms] = await Promise.all([
    heldQueue(db),
    db.select().from(missions).where(inArray(missions.status, ["submitted", "working"])).orderBy(desc(missions.createdAt)),
    roomsFor(db, { side: "us", name: "us" }),
  ]);
  const orgs = open.length ? await db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(inArray(organizations.id, open.map((m) => m.orgId))) : [];
  const [picks, outside] = await Promise.all([Promise.all(open.map((m) => suggestSuppliers(db, m.id))), leadsFor(db, open.map((m) => m.id))]);
  return (
    <main>
      <PageHead title="Missions & rooms" crumbs="Cockpit › Delivery" sub="One place where customers and suppliers work together. The filter holds contacts, prices, dates, complaints and attempts to go around us: release (as is or edited) or stop each one within 4 working hours. Choosing, signing and paying stay the customer's own buttons." />

      {sp.guestLink && <div className="card" style={{ borderColor: "#a9dcb8" }}><b>Private link ready.</b> Paste it into your LinkedIn message, phone message or call notes (nothing was emailed). It works 7 days; the person confirms their email with a code.<pre className="small" style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{inviteLink(sp.guestLink)}</pre></div>}
      {sp.guestSent && <div className="card"><b>Invitation emailed.</b> The room shows when they join.</div>}
      {sp.guestError && <div className="card"><b>Not invited:</b> {({ declined_before: "this person said \"not for me\" before: never contact again", not_available: "we turned this address away before", already_in_room: "already in the room", mission_closed: "the mission is closed", room_full: "the room has 8 suppliers" } as Record<string, string>)[sp.guestError] ?? "check the email and the name"}</div>}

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
          <div key={m.id} className="stack" style={{ gap: 8 }}>
          <form action={inviteForMission} className="card stack" style={{ gap: 8 }}>
            <input type="hidden" name="missionId" value={m.id} />
            <div className="row-between"><b>🎯 {m.title}</b><span className="badge">{m.status}</span></div>
            <div className="small muted">{orgs.find((o) => o.id === m.orgId)?.name} · {m.maxPriceEur != null ? `up to €${m.maxPriceEur}` : "no price limit"}{m.byDate ? ` · by ${m.byDate.toISOString().slice(0, 10)}` : ""}</div>
            <p className="small">{m.need}</p>
            {picks[i].length ? (
              <div className="stack" style={{ gap: 4 }}>
                <span className="small muted">Suppliers here, best fit first ({picks[i][0].by === "meaning" ? "matched by meaning" : "matched by words: meaning needs a private embeddings model, GEMINI_PAID_TIER=1"}):</span>
                {picks[i].slice(0, 8).map((p) => (
                  <label key={p.partner.id} className="small"><input type="checkbox" name="partnerId" value={p.partner.id} /> <b>{p.partner.name}</b> · fit {p.fit}{p.best ? ` · best: ${p.best.title}${p.best.priceEur != null ? ` €${p.best.priceEur}` : ""}` : ""} · <span className="muted">{p.why.join(" · ")}</span></label>
                ))}
                <button className="btn sm">Invite selected</button>
              </div>
            ) : <p className="small muted">No active supplier here fits this need: see the outside suppliers below, or recruit one (Partners).</p>}
          </form>
          <Outside m={m} outside={outside} />
          <InviteOutside missionId={m.id} />
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 24 }}>All rooms</h2>
      <RoomList list={rooms} lang="en" base="/cockpit/rooms" side="us" />
    </main>
  );
}

type Lead = Awaited<ReturnType<typeof leadsFor>>[number];
type Mission = typeof missions.$inferSelect;

/** Outside suppliers of one mission: drafted first messages to approve, approved calls to make, search again. */
function Outside({ m, outside }: { m: Mission; outside: Lead[] }) {
  const mine = outside.filter((l) => l.missionId === m.id);
  return (
    <div className="card stack" style={{ gap: 8 }}>
      <div className="row-between"><b>🔎 Outside suppliers for "{m.title}"</b><span className="muted small">{m.sourcedAt ? `searched ${m.sourcedAt.toISOString().slice(0, 16).replace("T", " ")}${m.sourcingTerm ? ` · map words "${m.sourcingTerm}"` : ""}` : "not searched yet"}</span></div>
      {!mine.length && <p className="small muted">{m.sourcedAt ? "Nobody found outside (or enough suppliers fit here)." : "The outside search runs by itself when fewer than two suppliers here fit."}</p>}
      {mine.map((l) => (
        <Fragment key={l.id}>
        {l.status === "approved" && l.channel === "phone" && <form id={`g-${l.id}`} action={inviteOutside} />}
        <form action={l.status === "proposed" ? decideSourcing : contactedSourcing} className="stack" style={{ gap: 6, borderTop: "1px solid var(--line, #eee)", paddingTop: 8 }}>
          <input type="hidden" name="id" value={l.id} />
          <div className="row-between">
            <span><b>{l.name}</b> <span className="badge">{l.source === "maps" ? "map" : l.source === "applicant" ? "earlier applicant" : "Persona Marketplace"}</span> · fit {l.fit}{l.city ? ` · ${l.city}` : ""}{l.country ? ` (${l.country})` : ""}</span>
            <span className="badge">{l.status}</span>
          </div>
          <div className="small muted">{l.why.join(" · ")}{l.website ? <> · <a href={l.website.startsWith("http") ? l.website : `https://${l.website}`} target="_blank" rel="noopener noreferrer">website</a></> : null}{l.phone ? ` · ☎ ${l.phone}` : ""}</div>
          {l.status === "proposed" ? (
            <>
              <label className="small">{l.channel === "marketplace" ? "Request to the listed company (goes to Marketplace requests, you pass it on)" : l.channel === "email" ? "Email invitation (sent on Approve)" : l.channel === "application" ? "Note (they applied: decide the application in Partners)" : "Call script (you call; nothing is sent)"} · {l.lang}
                <textarea name="draft" rows={5} defaultValue={l.draft} />
              </label>
              {l.channel === "phone" && <p className="small muted">Phone rules {l.country}: {rulesFor(l.country ?? "").phone.why}</p>}
              <div className="row" style={{ gap: 8 }}>
                <button className="btn ok sm" name="decision" value="approve">Approve</button>
                <button className="btn sm" name="decision" value="dismiss">Dismiss</button>
              </div>
            </>
          ) : (
            <>
              <pre className="small" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{l.draft}</pre>
              <button className="btn sm">Mark contacted</button>
              {l.channel === "phone" && <GuestFields leadId={l.id} missionId={m.id} lang={l.lang} />}
            </>
          )}
        </form>
        </Fragment>
      ))}
      <form action={searchOutside} className="row" style={{ gap: 8 }}>
        <input type="hidden" name="missionId" value={m.id} />
        <input name="term" placeholder="Map search words (product, no names)" defaultValue={m.sourcingTerm ?? ""} maxLength={80} />
        <button className="btn sm">Search outside again</button>
        <span className="small muted">up to {SOURCING.mapsMax} businesses from the map, in the customer's country</span>
      </form>
    </div>
  );
}

/** After the call (they said yes): the private link to the room, by email or copied for a LinkedIn or phone message. */
function GuestFields({ leadId, missionId, lang }: { leadId: string; missionId: string; lang: string }) {
  return (
    <details className="small">
      <summary>They agreed on the call → send them the private link to the room</summary>
      <div className="stack" style={{ gap: 6, marginTop: 6 }}>
        <input type="hidden" name="leadId" value={leadId} form={`g-${leadId}`} />
        <input type="hidden" name="missionId" value={missionId} form={`g-${leadId}`} />
        <input name="email" type="email" placeholder="Their email" form={`g-${leadId}`} />
        <input name="name" placeholder="Contact person" form={`g-${leadId}`} />
        <input name="note" placeholder="Shown to them as where we got the contact (default: our phone call)" form={`g-${leadId}`} />
        <select name="lang" defaultValue={lang} form={`g-${leadId}`}>{GUEST_LANG_NAMES.map(([x, n]) => <option key={x} value={x}>Writes in {n}</option>)}</select>
        <span className="row" style={{ gap: 8 }}>
          <button className="btn ok sm" name="send" value="email" form={`g-${leadId}`}>Email the link</button>
          <button className="btn sm" name="send" value="link" form={`g-${leadId}`}>Copy link (no email)</button>
        </span>
      </div>
    </details>
  );
}

/** Our team invites someone outside it knows of (a supplier's website, a fair, a recommendation). */
function InviteOutside({ missionId }: { missionId: string }) {
  return (
    <form action={inviteOutside} className="card stack" style={{ gap: 6 }}>
      <input type="hidden" name="missionId" value={missionId} />
      <b>✉️ Invite someone outside by private link</b>
      <span className="small muted">They see the need without the company's name and can ask and send an offer without an account. Cold email needs a legal basis in IT/DE: prefer "Copy link" for LinkedIn or a call.</span>
      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <input name="email" type="email" required placeholder="Email" />
        <input name="name" required placeholder="Contact person" />
        <input name="company" placeholder="Company (optional)" />
        <select name="lang" defaultValue="it">{GUEST_LANG_NAMES.map(([x, n]) => <option key={x} value={x}>Writes in {n}</option>)}</select>
      </div>
      <input name="note" required placeholder="Where we got the contact (shown to them, GDPR art. 14), e.g. your website contact page" />
      <span className="row" style={{ gap: 8 }}>
        <button className="btn sm" name="send" value="link">Copy link (no email)</button>
        <button className="btn ok sm" name="send" value="email">Email the link</button>
      </span>
    </form>
  );
}
