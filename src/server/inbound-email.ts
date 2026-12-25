import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { memberships, partners, roomMembers, rooms, user } from "@/db/schema";
import { type InboundEmail, inboundFromEnv } from "@/providers/inbound-email";
import type { Actor } from "./actor";
import { audit } from "./events";
import { postMessage, type Viewer } from "./rooms";

/*
 * Replies by email (guest entry, Javad 2026-12-25): every room email carries a Reply-To that names the member it went
 * to, signed with our secret (r-<member>-<signature>@INBOUND_EMAIL_DOMAIN). A reply comes back through the inbound
 * provider (src/providers/inbound-email) to /api/email/inbound and is posted in the room as that member, through the
 * same filter as a message typed in the room. It is accepted only from the address the email went to (the supplier's
 * or guest's address, or one of the company's people); anything else is dropped and logged.
 */

const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";
const sig = (memberId: string) => createHmac("sha256", secret()).update(`reply:${memberId}`).digest("hex").slice(0, 12);

/** The Reply-To for one room member, or null when replies by email are off. */
export function replyAddress(memberId: string, inbound: InboundEmail | null = inboundFromEnv()) {
  if (!inbound) return null;
  return `r-${memberId.replace(/-/g, "")}-${sig(memberId)}@${inbound.domain}`;
}

/** The member a reply address stands for, when its signature is ours. */
export function memberFromAddress(address: string, domain: string) {
  const m = address.toLowerCase().match(/^r-([0-9a-f]{32})-([0-9a-f]{12})@(.+)$/);
  if (!m || m[3] !== domain.toLowerCase()) return null;
  const id = `${m[1].slice(0, 8)}-${m[1].slice(8, 12)}-${m[1].slice(12, 16)}-${m[1].slice(16, 20)}-${m[1].slice(20)}`;
  const want = Buffer.from(sig(id));
  const got = Buffer.from(m[2]);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

/** Who may write as this member from this address, and as whom. */
async function senderFor(db: DbOrTx, member: typeof roomMembers.$inferSelect, room: typeof rooms.$inferSelect, from: string): Promise<{ viewer: Viewer; actor: Actor } | null> {
  if (member.side === "partner" && member.partnerId) {
    const [p] = await db.select().from(partners).where(eq(partners.id, member.partnerId));
    if (!p || p.email.toLowerCase() !== from) return null;
    const guest = p.status === "guest" || p.status === "applied";
    if (!guest && !["active", "paused"].includes(p.status)) return null;
    const actor: Actor = guest || !p.userId ? { type: "guest", id: p.id } : { type: "user", id: p.userId };
    return { viewer: { side: "partner", partnerId: p.id, name: p.name.split(" ")[0] }, actor };
  }
  if (member.side === "customer") {
    const [u] = await db.select({ id: user.id, name: user.name }).from(memberships).innerJoin(user, eq(user.id, memberships.userId)).where(and(eq(memberships.orgId, room.orgId), eq(user.email, from)));
    if (!u) return null;
    return { viewer: { side: "customer", orgId: room.orgId, name: u.name }, actor: { type: "user", id: u.id } };
  }
  return null;
}

/** Turns the provider's payload into room messages. Never throws for one bad mail: the provider would resend all. */
export async function receiveInbound(db: Db, payload: unknown, inbound: InboundEmail) {
  const out = { posted: 0, held: 0, dropped: 0 };
  const sys: Actor = { type: "system", id: "inbound-email" };
  for (const mail of inbound.parse(payload)) {
    const address = mail.to.find((a) => memberFromAddress(a, inbound.domain));
    const memberId = address ? memberFromAddress(address, inbound.domain) : null;
    const why = async (reason: string) => {
      out.dropped++;
      await audit(db, sys, "room.email_dropped", { type: "room_member", id: memberId ?? "unknown" }, null, { reason, from: mail.from.replace(/^(.).*@/, "$1…@") });
    };
    if (!memberId) continue;
    if (mail.spam) { await why("spam"); continue; }
    if (!mail.text.trim()) { await why("empty"); continue; }
    try {
      const [member] = await db.select().from(roomMembers).where(eq(roomMembers.id, memberId));
      const [room] = member ? await db.select().from(rooms).where(eq(rooms.id, member.roomId)) : [];
      if (!member || !room || member.status === "left") { await why("no_member"); continue; }
      if (room.status !== "open") { await why("room_closed"); continue; }
      const who = await senderFor(db, member, room, mail.from);
      if (!who) { await why("sender"); continue; }
      const row = await postMessage(db, who.actor, room.id, who.viewer, { text: mail.text.slice(0, 4000) });
      if (row.status === "held") out.held++;
      else out.posted++;
    } catch (e) {
      await why(e instanceof Error ? e.message.slice(0, 80) : "failed");
    }
  }
  return out;
}
