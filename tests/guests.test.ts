import { and, eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { auditLog, buyerLeads, buyerProfiles, events, guestInvites, guestSessions, notifications, partners, roomMembers, roomMessages } from "@/db/schema";
import { brevoInbound } from "@/providers/inbound-email/brevo";
import { stripQuoted } from "@/providers/inbound-email";
import {
  becomeAccount, buyerLinks, buyerRoomLink, chosenGuests, declineInvite, GUEST, guestFromSession, guestViewer, guestWatch, inviteGuest, invitesFor, maskEmail, openInvite, requestCode, requestRoomCode, verifyCode, verifyRoomCode,
} from "@/server/guests";
import { memberFromAddress, receiveInbound, replyAddress } from "@/server/inbound-email";
import { applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { chooseOffer, decideHeld, postMessage, roomView, sendOffer, startMission } from "@/server/rooms";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const DAY = 86_400_000;

async function customer(name = "Bianchi Imballaggi", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "manufacturing", locale: "it", baselineEur: 4000, email, contactName: "Marco Bianchi" }, "a-long-test-password"));
}
async function setup() {
  const c = await customer();
  // nobody on the platform fits: the mission starts without a room, the invitation opens it
  const m = await startMission(db, { type: "user", id: c.userId }, c.org.id, { need: "Laser cutting of 3 mm steel brackets, 400 pieces, delivered to Brescia" });
  return { c, m };
}
const asCompany = (orgId: string) => ({ source: "company" as const, orgId });
const person = { email: "Luca@Taglio-Laser.test", name: "Luca Verdi", company: "Taglio Laser Srl", lang: "it" as const };

describe("Guest entry: invitation and landing", () => {
  it("invites an outside person into the request room without the company's name, and tells them where we got the address", async () => {
    const { c, m } = await setup();
    const r = await inviteGuest(db, { type: "user", id: c.userId }, m.id, person, asCompany(c.org.id));
    expect(r.kind).toBe("guest");
    expect(r.token).toMatch(/^[\w-]{20,}$/);
    const [p] = await db.select().from(partners).where(eq(partners.email, "luca@taglio-laser.test"));
    expect(p).toMatchObject({ status: "guest", name: "Taglio Laser Srl", userId: null });
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "guestInvite"));
    expect(mail.email).toBe("luca@taglio-laser.test");
    expect(mail.body).toContain("/g/");
    expect(mail.body).not.toContain("Bianchi");
    const [ev] = await db.select().from(events).where(eq(events.type, "guest.invited"));
    expect(ev.payload).toMatchObject({ source: "company", send: "email" });
    // the company sees its invitation; no token is stored in clear
    expect((await invitesFor(db, r.roomId, "customer"))[0]).toMatchObject({ name: "Luca Verdi", status: "sent" });
    const [inv] = await db.select().from(guestInvites);
    expect(inv.tokenHash).not.toBe(r.token);

    const v = await openInvite(db, r.token!);
    expect(v.state).toBe("open");
    if (v.state !== "open") return;
    expect(v.lang).toBe("it");
    expect(v.customerCode).toMatch(/^C-/);
    expect(JSON.stringify(v)).not.toContain("Bianchi");
    expect(v.source.length).toBeGreaterThan(10);
    expect(v.email).toBe(maskEmail("luca@taglio-laser.test"));
    const [opened] = await db.select().from(guestInvites);
    expect(opened.status).toBe("opened");
  });

  it("limits company invitations and never invites an address that said no", async () => {
    const { c, m } = await setup();
    const by = asCompany(c.org.id);
    const r = await inviteGuest(db, sys, m.id, person, by);
    await declineInvite(db, r.token!);
    // name and address are wiped, only the keyed hash stays
    const [inv] = await db.select().from(guestInvites);
    expect(inv).toMatchObject({ status: "declined", email: null, name: "" });
    const [p] = await db.select().from(partners).where(eq(partners.id, inv.partnerId!));
    expect(p.status).toBe("removed");
    expect(p.email).toMatch(/@invalid$/);
    await expect(inviteGuest(db, sys, m.id, person, by)).rejects.toThrow(/not to be contacted/);
    await inviteGuest(db, sys, m.id, { ...person, email: "a@one.test" }, by);
    await inviteGuest(db, sys, m.id, { ...person, email: "b@two.test" }, by);
    // three per request, the "no" included
    await expect(inviteGuest(db, sys, m.id, { ...person, email: "d@four.test" }, by)).rejects.toThrow(/at most/);
    // another company cannot invite into this request
    const other = await customer("Altra Srl", "x@altra.test");
    await expect(inviteGuest(db, sys, m.id, { ...person, email: "c@three.test" }, asCompany(other.org.id))).rejects.toThrow();
  });

  it("invites an existing active supplier as a supplier, and a link-only invitation sends no email", async () => {
    const { c, m } = await setup();
    const app = await applyPartner(db, { kind: "company", name: "Alfa Laser", email: "alfa@laser.test", country: "IT", languages: ["it"], skills: ["industry"], consent: true });
    await decideApplication(db, sys, app.id, true, "a-long-test-password");
    const r = await inviteGuest(db, sys, m.id, { ...person, email: "alfa@laser.test" }, asCompany(c.org.id));
    expect(r).toMatchObject({ kind: "supplier", token: null });
    const link = await inviteGuest(db, sys, m.id, { ...person, email: "p@phone.test" }, { source: "team", sourceNote: "their website", send: "link" });
    expect(link.token).toBeTruthy();
    expect(await db.select().from(notifications).where(eq(notifications.email, "p@phone.test"))).toHaveLength(0);
  });
});

describe("Guest entry: code, room, account", () => {
  async function joined() {
    const { c, m } = await setup();
    const r = await inviteGuest(db, sys, m.id, person, asCompany(c.org.id));
    const now = new Date();
    const sent = await requestCode(db, r.token!, { name: "Luca Verdi", consent: true }, now);
    await expect(requestCode(db, r.token!, { name: "Luca Verdi", consent: true }, new Date(now.getTime() + 10_000))).rejects.toThrow(/wait/);
    await expect(verifyCode(db, r.token!, sent.code === "000000" ? "111111" : "000000", now)).rejects.toThrow(/wrong/);
    const v = await verifyCode(db, r.token!, sent.code, now);
    const g = (await guestFromSession(db, v.session))!;
    return { c, m, r, g, roomId: v.roomId };
  }

  it("joins with the 6-digit code under the next letter, sees the need and sends an offer checked by us", async () => {
    const { c, r, g, roomId } = await joined();
    expect(g.partner.status).toBe("guest");
    const [mem] = await db.select().from(roomMembers).where(eq(roomMembers.partnerId, g.partner.id));
    expect(mem.alias).toBe("A");
    expect((await openInvite(db, r.token!)).state).toBe("joined");
    const view = await roomView(db, roomId, guestViewer(g));
    expect(JSON.stringify(view)).not.toContain("Bianchi");
    const offer = await sendOffer(db, { type: "guest", id: g.partner.id }, roomId, guestViewer(g), { priceEur: 1800, basis: "firm", days: 10, scope: "400 brackets, laser cut, deburred" });
    expect((await roomView(db, roomId, { side: "customer", orgId: c.org.id, name: "Marco" })).offers).toHaveLength(0);
    await decideHeld(db, sys, offer.messageId!, { decision: "release" });
    const vc = await roomView(db, roomId, { side: "customer", orgId: c.org.id, name: "Marco" });
    expect(vc.offers.map((o) => o.priceEur)).toEqual([1800]);
    // the company sees "joined as Supplier A"
    const lines = await db.select().from(roomMessages).where(and(eq(roomMessages.roomId, roomId), eq(roomMessages.side, "system")));
    expect(JSON.stringify(lines.map((l) => l.parts))).toContain("guest_joined");
    expect((await db.select().from(events).where(eq(events.type, "guest.joined")))[0].payload).toMatchObject({ letter: "A" });

    // chosen but no account after 2 days → ops-watch (demo companies excluded, this one is real)
    await chooseOffer(db, sys, c.org.id, offer.id);
    expect(await chosenGuests(db, new Date(Date.now() + 3 * DAY))).toHaveLength(1);
    await becomeAccount(db, g, { password: "a-long-guest-password", skills: ["industry"], country: "it" });
    const [p] = await db.select().from(partners).where(eq(partners.id, g.partner.id));
    expect(p).toMatchObject({ status: "applied", country: "IT" });
    expect(p.userId).toBeTruthy();
    expect((await db.select().from(events).where(eq(events.type, "partner.applied")))[0].payload).toMatchObject({ guest: true });
    expect(await chosenGuests(db, new Date(Date.now() + 3 * DAY))).toHaveLength(0);
    // Javad accepts on his phone: same record, same rooms
    await decideApplication(db, sys, p.id, true);
    const [after] = await db.select().from(partners).where(eq(partners.id, p.id));
    expect(after.status).toBe("active");
  });

  it("lets a guest back in with a new code, and says nothing about addresses that are not in the room", async () => {
    const { roomId } = await joined();
    const later = new Date(Date.now() + 2 * 60_000);
    const unknown = await requestRoomCode(db, roomId, "nobody@else.test", later);
    expect(unknown).toMatchObject({ sent: true, code: null });
    const sent = await requestRoomCode(db, roomId, "LUCA@taglio-laser.test", later);
    expect(sent.code).toMatch(/^\d{6}$/);
    await expect(verifyRoomCode(db, roomId, "nobody@else.test", sent.code!, later)).rejects.toThrow(/wrong/);
    const back = await verifyRoomCode(db, roomId, "luca@taglio-laser.test", sent.code!, later);
    expect(await guestFromSession(db, back.session)).toBeTruthy();
    expect(await db.select().from(guestSessions)).toHaveLength(2);
  });

  it("turns a reply by email into a room message from that member, through the filter", async () => {
    const { roomId, g } = await joined();
    const inbound = brevoInbound("reply.example.test", "s3cret");
    const [mem] = await db.select().from(roomMembers).where(eq(roomMembers.partnerId, g.partner.id));
    const address = replyAddress(mem.id, inbound)!;
    expect(memberFromAddress(address, "reply.example.test")).toBe(mem.id);
    expect(memberFromAddress(address.replace(/-([0-9a-f]{12})@/, "-000000000000@"), "reply.example.test")).toBeNull();
    const item = (from: string, text: string, spam = 0) => ({ From: { Address: from }, To: [{ Address: address }], Subject: "Re: request", RawTextBody: `${text}\n\nOn Mon, Dec 21, 2026 Legend Partner wrote:\n> old text`, Spam: { Score: spam } });
    const out = await receiveInbound(db, { items: [item("luca@taglio-laser.test", "Do you need the brackets painted?"), item("intruder@evil.test", "hello"), item("luca@taglio-laser.test", "buy now", 9), item("luca@taglio-laser.test", "Call me on +39 333 1234567")] }, inbound);
    expect(out).toEqual({ posted: 1, held: 1, dropped: 2 });
    const msgs = await db.select().from(roomMessages).where(and(eq(roomMessages.roomId, roomId), eq(roomMessages.memberId, mem.id)));
    expect(msgs.map((x) => x.status).sort()).toEqual(["delivered", "held"]);
    expect(JSON.stringify(msgs.map((x) => x.parts))).not.toContain("old text");
    expect((await db.select().from(auditLog).where(eq(auditLog.action, "room.email_dropped"))).length).toBe(2);
  });
});

describe("Guest entry: watcher", () => {
  it("reminds once on day 3 with a fresh link, ends on day 7 and wipes the person's data", async () => {
    const { c, m } = await setup();
    const r = await inviteGuest(db, sys, m.id, person, asCompany(c.org.id));
    const day4 = new Date(Date.now() + 4 * DAY);
    expect(await guestWatch(db, day4)).toMatchObject({ reminded: 1, expired: 0 });
    expect(await guestWatch(db, day4)).toMatchObject({ reminded: 0 });
    // the old link stopped working; the reminder carried a new one
    expect((await openInvite(db, r.token!, day4)).state).toBe("gone");
    expect(await db.select().from(notifications).where(eq(notifications.template, "guestReminder"))).toHaveLength(1);
    const out = await guestWatch(db, new Date(Date.now() + (GUEST.inviteDays + 1) * DAY));
    expect(out).toMatchObject({ expired: 1, scrubbed: 0 });
    const [inv] = await db.select().from(guestInvites);
    expect(inv).toMatchObject({ status: "expired", email: null, name: "" });
    const [p] = await db.select().from(partners).where(eq(partners.id, inv.partnerId!));
    expect(p.status).toBe("removed");
  });

  it("parses Brevo's inbound payload and cuts the quoted mail", () => {
    const parsed = brevoInbound("Reply.Example.test", "k").parse({ items: [{ From: { Address: "A@B.test" }, To: [{ Address: "R-x@reply.example.test" }], Recipients: ["r-x@reply.example.test"], RawTextBody: "Yes\n\n-----Original Message-----\nold", SpamScore: 1 }] });
    expect(parsed).toEqual([{ to: ["r-x@reply.example.test"], from: "a@b.test", subject: "", text: "Yes", spam: false }]);
    expect(stripQuoted("Sì, va bene\nIl giorno lun 21 dic 2026, Legend ha scritto:\n> vecchio")).toBe("Sì, va bene");
  });
});

describe("Guest entry: buyers the buyer finder found (sale rooms)", () => {
  async function approvedBuyer(status = "approved") {
    const c = await customer("Laser Bianchi Srl", "s@laserbianchi.test");
    const [profile] = await db.insert(buyerProfiles).values({ orgId: c.org.id, status: "confirmed", sells: ["Laser cutting of steel parts", "Bending up to 4 m"], lang: "de" }).returning();
    const [lead] = await db.insert(buyerLeads).values({ orgId: c.org.id, profileId: profile.id, key: "mueller.example", name: "Müller Maschinenbau GmbH", country: "DE", message: { lang: "de", local: "Guten Tag …", by: "template" }, status, contact: { role: "Einkauf" } }).returning();
    return { c, lead };
  }

  it("needs our team's approval, then gives the company one stable link for its own message", async () => {
    const early = await approvedBuyer("kept");
    await expect(buyerRoomLink(db, sys, early.c.org.id, early.lead.id)).rejects.toThrow(/approves/);
    await db.execute(sql`truncate organizations, partners cascade`);
    const { c, lead } = await approvedBuyer();
    const a = await buyerRoomLink(db, sys, c.org.id, lead.id);
    const b = await buyerRoomLink(db, sys, c.org.id, lead.id);
    expect(b.link).toBe(a.link);
    // nothing is emailed by us: the company sends the link itself
    expect(await db.select().from(notifications)).toHaveLength(0);
    expect((await buyerLinks(db, c.org.id))[lead.id]).toMatchObject({ link: a.link, status: "sent" });
    // another company cannot make a link for this buyer
    const other = await customer("Altra Srl", "x@altra.test");
    await expect(buyerRoomLink(db, sys, other.org.id, lead.id)).rejects.toThrow();
  });

  it("lets the buyer in with their own address and a code, names the company, and moves the lead to replied", async () => {
    const { c, lead } = await approvedBuyer();
    const { link, roomId } = await buyerRoomLink(db, sys, c.org.id, lead.id);
    const t = link.split("/g/")[1];
    const v = await openInvite(db, t);
    expect(v).toMatchObject({ state: "open", role: "buyer", seller: "Laser Bianchi Srl", lang: "de", askEmail: true });
    await expect(requestCode(db, t, { name: "Anna Müller", consent: true })).rejects.toThrow(/email/);
    const sent = await requestCode(db, t, { name: "Anna Müller", consent: true, email: "Anna@Mueller.example" });
    const { session } = await verifyCode(db, t, sent.code);
    const g = (await guestFromSession(db, session))!;
    expect(g.partner.email).toBe("anna@mueller.example");
    const [after] = await db.select().from(buyerLeads).where(eq(buyerLeads.id, lead.id));
    expect(after.status).toBe("replied");
    // the company reads "the buyer"; the buyer reads the company's name, which is not hidden in its messages
    const seller = { side: "customer" as const, orgId: c.org.id, name: "Sara" };
    await postMessage(db, sys, roomId, seller, { text: "Laser Bianchi Srl can deliver in two weeks" });
    const vb = await roomView(db, roomId, guestViewer(g));
    expect(vb.room.kind).toBe("sale");
    expect(JSON.stringify(vb.messages)).toContain("Laser Bianchi Srl can deliver");
    expect(vb.waiting).toEqual({ key: "saleBuyer" });
    const vs = await roomView(db, roomId, seller);
    expect(vs.members.find((m) => m.side === "partner")?.label).toBe("buyer");
    // the buyer's contact details stay hidden from the company
    const held = await postMessage(db, { type: "guest", id: g.partner.id }, roomId, guestViewer(g), { text: "Call me on +49 151 2345678" });
    expect(held.status).toBe("held");
    // a buyer does not become a supplier applicant
    await expect(becomeAccount(db, g, { password: "a-long-guest-password", skills: ["industry"], country: "de" })).rejects.toThrow(/buyer/);
    expect((await buyerLinks(db, c.org.id))[lead.id]).toMatchObject({ status: "joined", link: null });
  });

  it("keeps a buyer's no: the company cannot invite that firm again", async () => {
    const { c, lead } = await approvedBuyer();
    const { link } = await buyerRoomLink(db, sys, c.org.id, lead.id);
    await declineInvite(db, link.split("/g/")[1]);
    await expect(buyerRoomLink(db, sys, c.org.id, lead.id)).rejects.toThrow(/not interested/);
    expect((await buyerLinks(db, c.org.id))[lead.id]).toMatchObject({ status: "declined" });
  });
});
