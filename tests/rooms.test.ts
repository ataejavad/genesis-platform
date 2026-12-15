import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { jobs, missions, projects, roomMembers, roomMessages, rooms } from "@/db/schema";
import { addService, applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { eraseCustomer } from "@/server/privacy";
import { filterMessage, overLimit } from "@/server/room-filter";
import {
  canSee, choicesWithoutOrder, chooseOffer, decideHeld, inviteSuppliers, openProjectRoom, postMessage, quietMissions, roomEvent, roomsFor, roomView, sendOffer, shouldNotify, staleHeld, startMission, suggestSuppliers, wantsMission,
} from "@/server/rooms";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;

async function customer(name = "Bianchi Imballaggi", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "manufacturing", locale: "it", baselineEur: 4000, email, contactName: "Marco Bianchi" }, "a-long-test-password"));
}
// suppliers are matched on their skills and on the services they describe (free words)
async function supplier(name: string, email: string, services: string[], skills: ("industry" | "crm")[] = ["industry"]) {
  const app = await applyPartner(db, { kind: "company", name, email, country: "IT", languages: ["it"], skills, consent: true });
  await decideApplication(db, sys, app.id, true, "a-long-test-password");
  for (const title of services) await addService(db, sys, app.id, { title, priceModel: "fixed", priceEur: 1000, deliveryDays: 14 });
  return app.id;
}
const cust = (orgId: string) => ({ side: "customer" as const, orgId, name: "Marco Bianchi" });
const part = (partnerId: string) => ({ side: "partner" as const, partnerId, name: "Supplier person" });
const us = { side: "us" as const, name: "Javad" };

describe("Room filter", () => {
  it("passes ordinary work and holds the five risky kinds, in four languages", () => {
    expect(filterMessage("Can you send the drawings of the second box?").hold).toBe(false);
    expect(filterMessage("Possiamo vederci la settimana prossima per il sopralluogo?").hold).toBe(false);
    expect(filterMessage("Il prezzo è 1.200 € al mese").risk).toContain("price");
    expect(filterMessage("Wir liefern bis Freitag, garantiert").risk).toContain("commitment");
    expect(filterMessage("Non funziona, vogliamo un rimborso").risk).toContain("complaint");
    expect(filterMessage("Scrivimi su WhatsApp, lavoriamo direttamente").risk).toContain("bypass");
    expect(filterMessage("قیمت نهایی را بفرستید").risk).toContain("price");
    const c = filterMessage("Call me on +39 333 123 4567 or mario@rossi.it", { labels: { contact: "⟦contact⟧", name: "⟦name⟧" } });
    expect(c.risk).toEqual(expect.arrayContaining(["contact", "bypass"]));
    expect(c.shown).not.toMatch(/333|mario@/);
    expect(filterMessage("Bianchi Imballaggi needs a sample", { hide: ["Bianchi Imballaggi"], labels: { contact: "C", name: "N" } }).shown).toBe("N needs a sample");
  });

  it("keeps an AI member within its company's limits", () => {
    expect(overLimit({ maxPriceEur: 1000 }, { priceEur: 1200 }, [])).toBe(true);
    expect(overLimit({ maxPriceEur: 1000 }, { priceEur: 900 }, [])).toBe(false);
    expect(overLimit({}, null, ["commitment"])).toBe(true);
    expect(overLimit({ mayCommit: true }, null, ["commitment"])).toBe(false);
  });

  it("knows a request to find a supplier", () => {
    expect(wantsMission("Find me a supplier for cardboard boxes")).toBe(true);
    expect(wantsMission("Cerco un fornitore di imballaggi a Brescia")).toBe(true);
    expect(wantsMission("Wir suchen einen Lieferanten für Kartons")).toBe(true);
    expect(wantsMission("برایم تأمین‌کننده پیدا کن")).toBe(true);
    expect(wantsMission("Show me my invoices")).toBe(false);
  });
});

describe("Missions and request rooms", () => {
  async function setup() {
    const c = await customer();
    const a = await supplier("Cartotecnica Alfa", "alfa@sup.test", ["Cardboard packaging", "Printed boxes"]);
    const b = await supplier("Beta Boxes", "beta@sup.test", ["Packaging for shipping"]);
    await supplier("Gamma CRM", "gamma@sup.test", ["CRM setup"], ["crm"]);
    const m = await startMission(db, { type: "user", id: c.userId }, c.org.id, { need: "Cardboard packaging boxes 30x20x10, 5000 a month, delivered to Brescia", maxPriceEur: 3000 });
    return { c, a, b, m };
  }

  it("invites suppliers that fit, under letters, without the company's name", async () => {
    const { c, a, b, m } = await setup();
    expect(m.status).toBe("working");
    expect((await suggestSuppliers(db, m.id)).map((x) => x.partner.id).sort()).toEqual([a, b].sort());
    const va = await roomView(db, m.roomId!, part(a));
    expect(JSON.stringify(va)).not.toContain("Bianchi");
    expect(va.room.customerCode).toMatch(/^C-/);
    expect(va.mission).toMatchObject({ maxPriceEur: null, status: null });
    // a supplier sees itself, the company's code and us: never the other supplier
    expect(va.members.filter((x) => x.side === "partner")).toHaveLength(1);
    const vc = await roomView(db, m.roomId!, cust(c.org.id));
    expect(vc.suppliers.map((s) => s.label).sort()).toEqual(["supplier:A", "supplier:B"]);
    expect(JSON.stringify(vc)).not.toMatch(/Alfa|Beta Boxes/);
    expect((await roomsFor(db, part(a)))[0]).toMatchObject({ invited: true, kind: "request" });
  });

  it("delivers ordinary messages, holds risky ones, and keeps suppliers apart", async () => {
    const { c, a, b, m } = await setup();
    const ask = await postMessage(db, sys, m.roomId!, part(a), { text: "Do you need printing on the boxes?" });
    expect(ask.status).toBe("delivered");
    const price = await postMessage(db, sys, m.roomId!, part(b), { text: "We can do it for 0,40 € each, call me on +39 333 1234567" });
    expect(price.status).toBe("held");
    expect(price.risk).toEqual(expect.arrayContaining(["price", "contact", "bypass"]));
    // the customer reads A's question, not B's held one; B never reads A
    const vc = await roomView(db, m.roomId!, cust(c.org.id));
    expect(vc.messages.filter((x) => x.side === "partner").map((x) => x.text)).toEqual(["Do you need printing on the boxes?"]);
    expect((await roomView(db, m.roomId!, part(b))).messages.some((x) => x.text.includes("printing"))).toBe(false);
    // the author sees its own message waiting
    expect((await roomView(db, m.roomId!, part(b))).messages.find((x) => x.id === price.id)).toMatchObject({ status: "held", own: true });
    // a customer's note to one supplier reaches only that one
    const members = await db.select().from(roomMembers).where(eq(roomMembers.roomId, m.roomId!));
    const memA = members.find((x) => x.partnerId === a)!;
    await postMessage(db, sys, m.roomId!, cust(c.org.id), { text: "Yes, one colour logo please", toMemberId: memA.id });
    expect((await roomView(db, m.roomId!, part(a))).messages.some((x) => x.text.includes("logo"))).toBe(true);
    expect((await roomView(db, m.roomId!, part(b))).messages.some((x) => x.text.includes("logo"))).toBe(false);
    // our team stops the held one: only its author sees why
    await decideHeld(db, sys, price.id, { decision: "reject", note: "Please send prices as an offer." });
    const vb = await roomView(db, m.roomId!, part(b));
    expect(vb.messages.find((x) => x.id === price.id)).toMatchObject({ status: "rejected" });
    expect(vb.messages.some((x) => x.data?.event === "not_passed")).toBe(true);
    expect((await roomView(db, m.roomId!, part(a))).messages.some((x) => x.data?.event === "not_passed")).toBe(false);
    expect((await roomView(db, m.roomId!, cust(c.org.id))).messages.some((x) => x.id === price.id)).toBe(false);
  });

  it("checks offers first, compares them, and lets only the customer choose", async () => {
    const { c, a, b, m } = await setup();
    const oa = await sendOffer(db, sys, m.roomId!, part(a), { priceEur: 2400, basis: "firm", days: 21, scope: "5000 boxes a month, one colour print, delivery included" });
    const ob = await sendOffer(db, sys, m.roomId!, part(b), { priceEur: 3400, basis: "estimate", days: 14, scope: "5000 boxes a month, plain, delivery extra" });
    expect((await roomView(db, m.roomId!, cust(c.org.id))).offers).toHaveLength(0);
    for (const o of [oa, ob]) await decideHeld(db, sys, o.messageId!, { decision: "release" });
    const [mm] = await db.select().from(missions).where(eq(missions.id, m.id));
    expect(mm.status).toBe("input-required");
    const vc = await roomView(db, m.roomId!, cust(c.org.id));
    expect(vc.offers.map((o) => [o.label, o.priceEur, o.overBudget])).toEqual([["supplier:A", 2400, false], ["supplier:B", 3400, true]]);
    expect(vc.waiting).toEqual({ key: "compare", n: 2 });
    // a supplier sees only its own offer
    expect((await roomView(db, m.roomId!, part(a))).offers.map((o) => o.priceEur)).toEqual([2400]);
    // another company cannot choose it
    const other = await customer("Altra Srl", "x@altra.test");
    await expect(chooseOffer(db, sys, other.org.id, oa.id)).rejects.toThrow();
    const r = await chooseOffer(db, sys, c.org.id, oa.id);
    const [done] = await db.select().from(missions).where(eq(missions.id, m.id));
    expect(done).toMatchObject({ status: "completed", chosenRoomId: r.roomId });
    const vd = await roomView(db, r.roomId, part(a));
    expect(vd.room.kind).toBe("direct");
    expect(vd.messages[0].data).toMatchObject({ event: "chosen", priceEur: 2400 });
    await expect(roomView(db, r.roomId, part(b))).rejects.toThrow();
    expect((await roomView(db, m.roomId!, part(a))).messages.some((x) => x.data?.event === "you_chosen")).toBe(true);
    // B was thanked and left the request
    expect((await roomsFor(db, part(b))).length).toBe(0);
    // our team owes the order: the watcher sees the direct room after a working day
    expect((await choicesWithoutOrder(db, new Date(Date.now() + 2 * 864e5))).map((x) => x.id)).toContain(r.roomId);
    await postMessage(db, sys, r.roomId, us, { text: "Order and contract follow today." });
    expect((await choicesWithoutOrder(db, new Date(Date.now() + 2 * 864e5))).map((x) => x.id)).not.toContain(r.roomId);
  });

  it("an AI member writing beyond its limits waits for a person", async () => {
    const { a, m } = await setup();
    await db.update(roomMembers).set({ kind: "agent", limits: { maxPriceEur: 1000 } }).where(eq(roomMembers.partnerId, a));
    const msg = await postMessage(db, sys, m.roomId!, part(a), { text: "We deliver within 10 days" }, { authorKind: "agent" });
    expect(msg).toMatchObject({ status: "held", authorKind: "agent" });
    expect(msg.risk).toEqual(expect.arrayContaining(["commitment", "limit"]));
  });

  it("emails one note per quiet spell and watches held messages and quiet missions", async () => {
    const { c, a, m } = await setup();
    const one = await postMessage(db, sys, m.roomId!, part(a), { text: "Which delivery address?" });
    expect((await shouldNotify(db, one.id)).map((x) => x.side)).toEqual(["customer"]);
    const two = await postMessage(db, sys, m.roomId!, part(a), { text: "And which pallet type?" });
    expect(await shouldNotify(db, two.id)).toEqual([]);
    const held = await postMessage(db, sys, m.roomId!, cust(c.org.id), { text: "Our budget is 2000 euro" });
    expect((await staleHeld(db, 4, new Date(Date.now() + 5 * 36e5))).map((x) => x.id)).toContain(held.id);
    const lonely = await startMission(db, sys, c.org.id, { need: "Translation of our catalogue into Japanese" });
    expect(lonely.status).toBe("submitted");
    expect((await quietMissions(db, new Date(Date.now() + 3 * 864e5))).map((x) => x.id)).toContain(lonely.id);
    // our team can still invite by hand
    const r = await inviteSuppliers(db, sys, lonely.id, [a]);
    expect(r.invited).toBe(1);
  });
});

describe("Project rooms", () => {
  it("open by themselves when a supplier takes a project job, and show work events to the right side", async () => {
    const c = await customer();
    const a = await supplier("Alfa Dev", "dev@sup.test", ["CRM setup"], ["crm"]);
    const [p] = await db.insert(projects).values({ code: "P-9001", orgId: c.org.id, title: "CRM setup", risk: "low", priceEur: 5000, budgetEur: 3000, dueAt: new Date(Date.now() + 30 * 864e5), createdBy: "test" }).returning();
    const [j] = await db.insert(jobs).values({ title: "Configure CRM", brief: "x", payEur: 1000, dueAt: new Date(Date.now() + 10 * 864e5), createdBy: "test", projectId: p.id, partnerId: a, status: "assigned", customerOrgId: c.org.id, customerCode: "C-TEST · manufacturing · IT" }).returning();
    const r1 = await openProjectRoom(db, j.id);
    const r2 = await openProjectRoom(db, j.id);
    expect(r1!.id).toBe(r2!.id);
    await roomEvent(db, "milestone.ready", null, { projectId: p.id, title: "Step 1" });
    const vc = await roomView(db, r1!.id, cust(c.org.id));
    expect(vc.messages.map((x) => x.data?.event)).toEqual(["project_opened", "milestone_ready"]);
    const va = await roomView(db, r1!.id, part(a));
    expect(va.messages.map((x) => x.data?.event)).toEqual(["project_opened"]);
    expect(JSON.stringify(va)).not.toContain("Bianchi");
    expect(vc.members.find((x) => x.side === "partner")?.label).toBe("team");
    await roomEvent(db, "project.closed", p.id, {});
    const [closed] = await db.select().from(rooms).where(eq(rooms.id, r1!.id));
    expect(closed.status).toBe("closed");
    await expect(postMessage(db, sys, r1!.id, cust(c.org.id), { text: "hello" })).rejects.toThrow(/closed/);
  });

  it("erasing a customer removes what its people wrote", async () => {
    const c = await customer();
    const a = await supplier("Cartotecnica Alfa", "alfa@sup.test", ["Cardboard packaging"]);
    const m = await startMission(db, sys, c.org.id, { need: "Cardboard packaging boxes for our shop" });
    await postMessage(db, sys, m.roomId!, cust(c.org.id), { text: "We are Bianchi in via Roma 1" });
    await postMessage(db, sys, m.roomId!, part(a), { text: "Thanks, noted" });
    await eraseCustomer(db, sys, c.org.id);
    const rows = await db.select().from(roomMessages).where(eq(roomMessages.roomId, m.roomId!));
    expect(rows.filter((x) => x.side === "customer").every((x) => x.body === "[erased]")).toBe(true);
    expect(rows.some((x) => x.body === "Thanks, noted")).toBe(true);
    expect(canSee(rows.find((x) => x.side === "partner")!, us, rows[0] as never)).toBe(true);
  });
});
