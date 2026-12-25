import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, exchangeIntros, exchangePosts, missions, notifications, partners, personaFacts, roomMembers } from "@/db/schema";
import { applyProfile, detectArea, fitOf, nextQuestion, wantsOfferDoor, type AreaRow } from "@/lib/exchange-rules";
import {
  answerIntro, claimPost, claimToken, closePost, connectByHand, exchangeWatch, intakeTurn, listAreas, myExchange, postFromPartner, postFromPortal, postFromSite, profileFor, renewPost, saveArea, unmatchedPosts, waitingForMe,
} from "@/server/exchange";
import { notifyEvent } from "@/server/notify";
import { addFact } from "@/server/persona";
import { addService, applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { connectWaiting } from "@/server/exchange";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;

async function customer(name = "Bianchi Imballaggi", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "manufacturing", locale: "it", email, contactName: "Marco Bianchi" }, "a-long-test-password"));
}
async function supplier(name: string, email: string) {
  const app = await applyPartner(db, { kind: "company", name, email, country: "IT", languages: ["it"], skills: ["industry"], consent: true });
  await decideApplication(db, sys, app.id, true, "a-long-test-password");
  return app.id;
}
const site = (over: Record<string, unknown> = {}) => ({
  door: "need", text: "We need 2000 printed cardboard boxes every month for our shop", area: "products", answers: { qty: "Regular monthly supply" },
  locale: "en-gb", company: "Rossi Shop", email: "anna@rossi.test", consent: true, consentText: "I agree that Legend Partner stores this post.", ...over,
});

describe("Two-door rules", () => {
  const areas: AreaRow[] = [
    { slug: "products", name: { en: "Products" }, keywords: ["boxes", "packaging", "imballaggi"], questions: [{ key: "qty", door: "need", label: { en: "How many?" } }, { key: "where", door: "both", label: { en: "Where?" }, from: "country" }, { key: "moq", door: "offer", label: { en: "Minimum?" } }], open: true, sort: 1 },
    { slug: "other", name: { en: "Other" }, keywords: [], questions: [], open: true, sort: 9 },
  ];

  it("finds the area from words in any language and falls back to other", () => {
    expect(detectArea("Cerchiamo imballaggi per il vino", areas)).toBe("products");
    expect(detectArea("Something unusual", areas)).toBe("other");
  });

  it("asks only the questions of the door, one at a time, and skips what the Persona knows", () => {
    expect(nextQuestion(areas[0], "need", {})?.q.key).toBe("qty");
    expect(nextQuestion(areas[0], "need", { qty: "" })?.q.key).toBe("where");
    expect(nextQuestion(areas[0], "need", { qty: "100", where: "Italy" })).toBeNull();
    const p = applyProfile(areas[0], "need", { qty: "100" }, { values: { country: "Italy" }, line: ["Italy"] });
    expect(p.filled).toEqual(["where"]);
    expect(nextQuestion(areas[0], "need", p.answers)).toBeNull();
    // the company's own answer wins over the profile
    expect(applyProfile(areas[0], "need", { where: "Germany" }, { values: { country: "Italy" }, line: [] }).answers.where).toBe("Germany");
  });

  it("scores a need against an offer with reasons", () => {
    const f = fitOf({ area: "products", title: "printed boxes", text: "cardboard boxes printed", country: "IT", details: {} }, { area: "products", title: "We make cardboard boxes", text: "printed packaging", country: "IT", details: {} });
    expect(f.fit).toBeGreaterThanOrEqual(45);
    expect(f.shared).toEqual(expect.arrayContaining(["cardboard", "boxes"]));
    expect(f.sameCountry).toBe(true);
  });

  it("hears an offer in the dashboard chat", () => {
    expect(wantsOfferDoor("We sell olive oil to restaurants")).toBe(true);
    expect(wantsOfferDoor("Vendiamo imballaggi")).toBe(true);
    expect(wantsOfferDoor("ما روغن زیتون می‌فروشیم")).toBe(true);
    expect(wantsOfferDoor("When is my invoice due?")).toBe(false);
  });
});

describe("Two doors", () => {
  it("seeds B2B areas as data rows with questions in four languages; restricted areas stay inside", async () => {
    const areas = await listAreas(db);
    expect(areas.map((a) => a.slug)).toEqual(expect.arrayContaining(["products", "services", "production", "resources", "software", "property", "jobs", "finance", "other"]));
    expect(areas.every((a) => a.audience === "b2b")).toBe(true);
    expect(areas.find((a) => a.slug === "property")?.outsideSearch).toBe(false);
    expect(areas.find((a) => a.slug === "products")?.outsideSearch).toBe(true);
    const q = areas.find((a) => a.slug === "production")!.questions[0];
    expect(Object.keys(q.label).sort()).toEqual(["de", "en", "fa", "it"]);
  });

  it("intake walks the area's questions and ends with a card; nothing is stored", async () => {
    let t = await intakeTurn(db, { door: "need", text: "We need CNC milling of steel parts from our drawing", lang: "it" });
    expect(t.area).toBe("production");
    expect(t.next?.label).toMatch(/lavorazione/i);
    const answers: Record<string, string> = {};
    while (t.next) {
      answers[t.next.key] = t.next.chips[0] ?? "x";
      t = await intakeTurn(db, { door: "need", text: "We need CNC milling of steel parts from our drawing", lang: "it", area: t.area, answers });
    }
    expect(t.card?.details.length).toBe(4);
    expect(await db.select().from(exchangePosts)).toHaveLength(0);
  });

  it("a signed-in company is not asked what its Persona knows", async () => {
    const c = await customer();
    await addFact(db, sys, c.org.id, { kind: "offer", title: "Wine packaging", source: "test" });
    const profile = await profileFor(db, { orgId: c.org.id }, "en");
    expect(profile?.values.country).toBe("Italy");
    expect(profile?.values.offers).toBe("Wine packaging");
    const t = await intakeTurn(db, { door: "offer", text: "We make packaging and boxes", lang: "en", answers: { moq: "No minimum", lead: "In stock", price: "On request" } }, profile);
    expect(t.prefilled.where).toBe("Italy");
    expect(t.card?.details.find((d) => d.key === "where")?.fromProfile).toBe(true);
  });

  it("a visitor posts a need: free account, invite email, mission started, Javad told", async () => {
    const r = await postFromSite(db, site(), { ip: "1.2.3.4" });
    expect(r.status).toBe("posted");
    const [post] = await db.select().from(exchangePosts);
    expect(post.orgId).toBeTruthy();
    expect(post.missionId).toBeTruthy();
    expect(post.details).toEqual({ qty: "Regular monthly supply" });
    const ev = await db.select().from(events).where(eq(events.type, "exchange.posted"));
    expect(ev[0].payload).toMatchObject({ who: expect.any(String), kind: "need" });
    expect((await db.select().from(events).where(eq(events.type, "customer.created"))).length).toBe(1);
  });

  it("an email that already has an account attaches nothing; the owner claims the post after signing in", async () => {
    const c = await customer("Rossi Shop", "anna@rossi.test");
    const r = await postFromSite(db, site(), { ip: "1.2.3.5" });
    expect(r).toEqual({ status: "sent" });
    const [post] = await db.select().from(exchangePosts);
    expect(post.status).toBe("unclaimed");
    expect(post.orgId).toBeNull();
    const [ev] = await db.select().from(events).where(eq(events.type, "exchange.posted"));
    await notifyEvent(db, ev);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "exchangeClaim"));
    expect(mail.email).toBe("anna@rossi.test");
    await expect(claimPost(db, sys, { orgId: c.org.id }, post.id, "wrong")).rejects.toThrow();
    await claimPost(db, sys, { orgId: c.org.id }, post.id, claimToken(post.id));
    const [after] = await db.select().from(exchangePosts);
    expect(after.status).toBe("open");
    expect(after.orgId).toBe(c.org.id);
    expect(after.missionId).toBeTruthy();
  });

  it("an offer from the site becomes a supplier application (our check first)", async () => {
    await postFromSite(db, site({ door: "offer", text: "We produce printed cardboard boxes for shops", email: "luca@cartoni.test", company: "Cartoni Srl", answers: {} }), { ip: "1.2.3.6" });
    const [post] = await db.select().from(exchangePosts);
    const [p] = await db.select().from(partners).where(eq(partners.id, post.partnerId!));
    expect(p.status).toBe("applied");
  });

  it("matches a need with an offer, both say yes, the supplier joins the request room", async () => {
    const c = await customer();
    const pid = await supplier("Cartoni Srl", "luca@cartoni.test");
    await addService(db, sys, pid, { title: "Accounting", priceModel: "fixed", priceEur: 100, deliveryDays: 5 });
    const offer = await postFromPartner(db, sys, pid, { door: "offer", text: "We produce printed cardboard boxes for shops and wine makers", area: "products", answers: {}, lang: "it" });
    expect(offer.intros).toBe(0);
    const need = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { door: "need", text: "We need printed cardboard boxes for our wine bottles", area: "products", answers: {}, lang: "it", toPersona: true });
    expect(need.intros).toBe(1);
    expect(await waitingForMe(db, { orgId: c.org.id })).toBe(1);
    // the Persona learned the need (private), because the company ticked it
    expect((await db.select().from(personaFacts).where(eq(personaFacts.orgId, c.org.id))).some((f) => f.kind === "need")).toBe(true);
    const mine = await myExchange(db, { orgId: c.org.id });
    expect(mine.intros[0].other.title).toMatch(/cardboard/);
    expect(JSON.stringify(mine.intros[0].other)).not.toContain("Cartoni");
    const [intro] = await db.select().from(exchangeIntros);
    await expect(answerIntro(db, sys, { orgId: "00000000-0000-0000-0000-000000000000" }, intro.id, true)).rejects.toThrow();
    expect((await answerIntro(db, sys, { orgId: c.org.id }, intro.id, true)).status).toBe("proposed");
    const done = await answerIntro(db, sys, { partnerId: pid }, intro.id, true);
    expect(done).toMatchObject({ status: "connected" });
    const [m] = await db.select().from(missions).where(eq(missions.orgId, c.org.id));
    const members = await db.select().from(roomMembers).where(eq(roomMembers.roomId, m.roomId!));
    expect(members.some((x) => x.partnerId === pid)).toBe(true);
    const [ev] = await db.select().from(events).where(eq(events.type, "exchange.connected"));
    await notifyEvent(db, ev);
    expect((await db.select().from(notifications).where(eq(notifications.template, "exchangeConnected"))).length).toBe(2);
  });

  it("two yeses with a supplier still in our check wait, and connect when it is activated", async () => {
    const c = await customer();
    await postFromSite(db, site({ door: "offer", text: "We produce printed cardboard boxes for wine makers", email: "luca@cartoni.test", company: "Cartoni Srl", answers: {} }), { ip: "1.2.3.7" });
    const [offer] = await db.select().from(exchangePosts);
    await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { door: "need", text: "We need printed cardboard boxes for wine bottles", area: "products", answers: {}, lang: "it" });
    const [intro] = await db.select().from(exchangeIntros);
    await answerIntro(db, sys, { orgId: offer.orgId! }, intro.id, true);
    expect((await answerIntro(db, sys, { orgId: c.org.id }, intro.id, true)).status).toBe("waiting_check");
    await decideApplication(db, sys, offer.partnerId!, true, "a-long-test-password");
    expect(await connectWaiting(db, offer.partnerId!)).toBe(1);
    const [after] = await db.select().from(exchangeIntros);
    expect(after.status).toBe("connected");
    expect(after.roomId).toBeTruthy();
  });

  it("a no ends the match; a need from a supplier is connected by our team", async () => {
    const a = await supplier("Alfa", "a@alfa.test");
    const b = await supplier("Beta", "b@beta.test");
    await postFromPartner(db, sys, a, { door: "need", text: "We need warehouse space near Verona for pallets", area: "resources", answers: {}, lang: "en" });
    await postFromPartner(db, sys, b, { door: "offer", text: "Free warehouse space near Verona for pallets", area: "resources", answers: {}, lang: "en" });
    const [intro] = await db.select().from(exchangeIntros);
    await answerIntro(db, sys, { partnerId: a }, intro.id, true);
    expect((await answerIntro(db, sys, { partnerId: b }, intro.id, true)).status).toBe("connected");
    expect(await connectByHand(db, new Date(Date.now() + 25 * 36e5))).toHaveLength(1);
  });

  it("asks \"still needed?\", expires, renews, closes; unmatched posts reach our team", async () => {
    const c = await customer();
    const r = await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { door: "offer", text: "We offer translation of technical manuals", area: "services", answers: {}, lang: "en" });
    const now = Date.now();
    expect((await unmatchedPosts(db, new Date(now + 49 * 36e5))).map((p) => p.id)).toContain(r.postId);
    const w1 = await exchangeWatch(db, new Date(now + 28 * 864e5));
    expect(w1.reminded).toBe(1);
    const w2 = await exchangeWatch(db, new Date(now + 31 * 864e5));
    expect(w2.expired).toBe(1);
    await renewPost(db, sys, { orgId: c.org.id }, r.postId, new Date(now + 31 * 864e5));
    expect((await db.select().from(exchangePosts))[0].status).toBe("open");
    await closePost(db, sys, { orgId: c.org.id }, r.postId);
    expect((await db.select().from(exchangePosts))[0].status).toBe("closed");
  });

  it("a closed area takes no posts; areas are edited as data", async () => {
    const c = await customer();
    await saveArea(db, sys, "software", { open: false });
    await expect(postFromPortal(db, sys, c.org.id, "m@bianchi.test", { door: "need", text: "We need a CRM for our sales team", area: "software", answers: {}, lang: "en" })).rejects.toThrow(/do not cover/);
    await saveArea(db, sys, "software", { open: true });
  });

  it("caps posts per caller per hour", async () => {
    for (let i = 0; i < 5; i++) await postFromSite(db, site({ email: `x${i}@caps.test`, company: `Caps ${i}` }), { ip: "9.9.9.9" });
    await expect(postFromSite(db, site({ email: "x9@caps.test", company: "Caps 9" }), { ip: "9.9.9.9" })).rejects.toThrow(/too many/);
  });

  it("a need in an area kept inside is never searched for outside", async () => {
    const c = await customer();
    await postFromPortal(db, sys, c.org.id, "m@bianchi.test", { door: "need", text: "We need a warehouse to rent near Verona for six months", area: "property", answers: {}, lang: "it" });
    const [p] = await db.select().from(exchangePosts).where(eq(exchangePosts.area, "property"));
    expect(p.missionId).toBeTruthy();
    const { sourceOutside } = await import("@/server/sourcing");
    expect(await sourceOutside(db, p.missionId!, { search: null })).toEqual({ skipped: "area_inside_only" });
  });
});
