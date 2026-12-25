import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { events, marketplaceListings, marketplaceRequests, missions, notifications, partners, sourcingLeads, trustProfiles } from "@/db/schema";
import type { CompanySearch } from "@/providers/company-search";
import { type Embedder, privateEmbedder } from "@/providers/embeddings";
import { clearMatchCache, matchSuppliers } from "@/server/matching";
import { addService, applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { eraseCustomer } from "@/server/privacy";
import { startMission, suggestSuppliers } from "@/server/rooms";
import { decideLead, draftFor, markContacted, searchTermOf, sourceOutside, sourcingDue, sourcingStuck } from "@/server/sourcing";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
afterEach(() => clearMatchCache());

/*
 * A stand-in for a meaning model: words of one concept in any language land on the same axis, so "scatole in cartone"
 * is close to "cardboard boxes" although they share no word. Calibrated like a real model: unrelated ≈ 0.45.
 */
const CONCEPTS = [
  ["box", "boxes", "scatole", "scatola", "cartone", "cardboard", "packaging", "imballaggi", "kartons"],
  ["web", "website", "sito", "webseite"],
  ["crm", "salesforce", "hubspot"],
];
const meaning: Embedder & { calls: number } = {
  provider: "fake-model",
  model: "fake-model-1",
  dims: 4,
  privateOk: true,
  calls: 0,
  async embed(texts) {
    meaning.calls++;
    return texts.map((t) => {
      const w = t.toLowerCase().split(/[^\p{L}]+/u);
      const v = [0.9, ...CONCEPTS.map((c) => (w.some((x) => c.includes(x)) ? 1 : 0))];
      const len = Math.hypot(...v);
      return v.map((x) => x / len);
    });
  },
};

async function customer(name = "Bianchi Imballaggi", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "manufacturing", locale: "it", baselineEur: 4000, email, contactName: "Marco Bianchi" }, "a-long-test-password"));
}
async function supplier(name: string, email: string, services: { title: string; priceEur?: number }[], opts: { skills?: ("industry" | "crm" | "web")[]; accept?: boolean | null; pitch?: string } = {}) {
  const app = await applyPartner(db, { kind: "company", name, email, country: "IT", languages: ["it"], skills: opts.skills ?? ["industry"], pitch: opts.pitch, consent: true });
  if (opts.accept !== null) await decideApplication(db, sys, app.id, opts.accept ?? true, "a-long-test-password");
  for (const s of services) await addService(db, sys, app.id, { title: s.title, priceModel: "fixed", priceEur: s.priceEur ?? 1000, deliveryDays: 14 });
  return app.id;
}

describe("Smart matching: needs → suppliers by meaning", () => {
  it("finds a supplier that shares no word with the need, when a meaning model may see it", async () => {
    const box = await supplier("Cartotecnica Alfa", "alfa@sup.test", [{ title: "Scatole in cartone ondulato", priceEur: 2500 }]);
    await supplier("Gamma CRM", "gamma@sup.test", [{ title: "HubSpot setup" }], { skills: ["crm"] });
    const need = { text: "Cardboard boxes 30x20x10, 5000 a month", demo: false, maxPriceEur: 3000, country: "IT", lang: "it" };
    // by words only: nothing in common, nobody fits
    expect(await matchSuppliers(db, need, { embedder: privateEmbedder(false, {}) })).toEqual([]);
    // by meaning: the box maker, with its reasons; the CRM firm stays out
    const hits = await matchSuppliers(db, need, { embedder: meaning });
    expect(hits.map((h) => h.partner.id)).toEqual([box]);
    expect(hits[0]).toMatchObject({ by: "meaning", best: { title: "Scatole in cartone ondulato", priceEur: 2500 } });
    expect(hits[0].fit).toBeGreaterThanOrEqual(70);
    expect(hits[0].why.join(" ")).toMatch(/close in meaning.*Scatole/);
    expect(hits[0].why).toContain("from €2500, within the limit");
  });

  it("ranks by meaning, words, price, trust and free capacity, and says why", async () => {
    const cheap = await supplier("Alfa", "a@sup.test", [{ title: "Cardboard packaging boxes", priceEur: 900 }]);
    const dear = await supplier("Beta", "b@sup.test", [{ title: "Cardboard packaging boxes", priceEur: 9000 }]);
    await db.insert(trustProfiles).values({ partnerId: cheap, level: "verified", score: 90 });
    const hits = await matchSuppliers(db, { text: "Cardboard packaging boxes for shipping", demo: false, maxPriceEur: 2000 }, { embedder: meaning });
    expect(hits.map((h) => h.partner.id)).toEqual([cheap, dear]);
    expect(hits[1].why).toContain("from €9000, above the limit");
    expect(hits[0].why).toContain("trust: verified");
    expect(hits[0].parts.find((p) => p.factor === "price")).toMatchObject({ points: 10, max: 10 });
  });

  it("keeps a real customer's need away from a model that may train on it", () => {
    const free = { EMBEDDINGS_PROVIDER: "gemini", GEMINI_API_KEY: "k" };
    expect(privateEmbedder(false, free).provider).toBe("local");
    expect(privateEmbedder(true, free).provider).toBe("gemini");
    expect(privateEmbedder(false, { ...free, GEMINI_PAID_TIER: "1" }).provider).toBe("gemini");
  });

  it("a mission invites the best fits by meaning and leaves weak ones out", async () => {
    const c = await customer();
    const a = await supplier("Alfa", "a@sup.test", [{ title: "Cardboard packaging", priceEur: 1000 }]);
    await supplier("Gamma", "g@sup.test", [{ title: "CRM setup" }], { skills: ["crm"] });
    const m = await startMission(db, { type: "user", id: c.userId }, c.org.id, { need: "Cardboard packaging boxes 30x20x10, 5000 a month", maxPriceEur: 3000 });
    expect(m.status).toBe("working");
    expect((await suggestSuppliers(db, m.id)).map((x) => x.partner.id)).toEqual([a]);
  });
});

describe("Outside sourcing: nobody here fits → look outside, drafts wait for us", () => {
  const map = (places: Awaited<ReturnType<CompanySearch["search"]>>): CompanySearch & { asked: string[] } => {
    const s = { provider: "fake-map", eurPerResult: 0.004, asked: [] as string[], async search(q: { term: string }) { s.asked.push(q.term); return places; } };
    return s;
  };

  async function setup() {
    const c = await customer();
    await supplier("Gamma CRM", "g@sup.test", [{ title: "CRM setup" }], { skills: ["crm"] });
    const listing = (await db.insert(marketplaceListings).values({ slug: "scatolificio-rossi", name: "Scatolificio Rossi", country: "IT", offers: [{ it: "Scatole in cartone su misura" }], locale: "it-it", status: "live", contactEmail: "info@rossi.test" }).returning())[0];
    const turnedAway = await supplier("Delta Pack", "d@sup.test", [], { accept: false, pitch: "Cardboard packaging and boxes for e-commerce" });
    const m = (await db.insert(missions).values({ orgId: c.org.id, title: "Cardboard boxes 30x20x10", need: "Cardboard boxes 30x20x10 for Bianchi Imballaggi, 5000 a month. Call me on +39 333 1234567", maxPriceEur: 3000, createdBy: "test" }).returning())[0];
    return { c, listing, turnedAway, m };
  }

  it("finds marketplace listings, earlier applicants and map businesses, with drafts in their language and no customer name", async () => {
    const { listing, turnedAway, m } = await setup();
    const s = map([
      { name: "Cartonificio Verdi", category: "Fornitore di imballaggi", city: "Brescia", website: "https://www.verdi.test/", phone: "+39 030 111", rating: 4.8, reviews: 40 },
      { name: "Closed Box", category: "Packaging", closed: true, phone: "1" },
    ]);
    const r = await sourceOutside(db, m.id, { search: s, embedder: meaning });
    expect(r).toMatchObject({ marketplace: 1, applicant: 1, maps: 1 });
    expect(s.asked).toEqual(["cardboard boxes"]);
    const leads = await db.select().from(sourcingLeads).where(eq(sourcingLeads.missionId, m.id));
    expect(leads.map((l) => [l.source, l.channel, l.status]).sort()).toEqual([["applicant", "email", "proposed"], ["maps", "phone", "proposed"], ["marketplace", "marketplace", "proposed"]]);
    expect(leads.find((l) => l.source === "marketplace")!.ref).toBe(listing.id);
    expect(leads.find((l) => l.source === "applicant")!.ref).toBe(turnedAway);
    expect(leads.find((l) => l.source === "maps")).toMatchObject({ ref: "verdi.test", lang: "it", phone: "+39 030 111" });
    for (const l of leads) {
      expect(l.draft).not.toMatch(/Bianchi|333/);
      expect(l.draft).toContain("Cardboard boxes 30x20x10");
    }
    expect(leads.find((l) => l.source === "maps")!.draft).toMatch(/^Traccia per la chiamata/);
    const [ev] = await db.select().from(events).where(eq(events.type, "mission.sourced"));
    expect(ev.payload).toMatchObject({ found: 3, here: 0 });
    expect(JSON.stringify(ev.payload)).not.toMatch(/Rossi|Verdi|Bianchi/);
    // a second run keeps one row per company
    await sourceOutside(db, m.id, { search: s, embedder: meaning, force: true });
    expect(await db.select().from(sourcingLeads).where(eq(sourcingLeads.missionId, m.id))).toHaveLength(3);
  });

  it("does not look outside when enough suppliers here fit, and demo missions never use the map", async () => {
    const { m } = await setup();
    await supplier("Alfa", "a@sup.test", [{ title: "Cardboard boxes" }]);
    await supplier("Beta", "b@sup.test", [{ title: "Packaging boxes" }]);
    const s = map([{ name: "X", phone: "1" }]);
    expect(await sourceOutside(db, m.id, { search: s, embedder: meaning })).toMatchObject({ skipped: "enough", here: 2 });
    expect(s.asked).toEqual([]);
    const [after] = await db.select().from(missions).where(eq(missions.id, m.id));
    expect(after.sourcedAt).not.toBeNull();
    expect((await sourcingDue(db)).missions).toBe(0);
  });

  it("approving does what the channel says; nothing reaches a company before", async () => {
    const { m } = await setup();
    await sourceOutside(db, m.id, { search: map([{ name: "Cartonificio Verdi", category: "Imballaggi in cartone", website: "verdi.test", phone: "+39 030 111" }]), embedder: meaning });
    const leads = await db.select().from(sourcingLeads).where(eq(sourcingLeads.missionId, m.id));
    expect(await db.select().from(marketplaceRequests)).toHaveLength(0);
    expect((await db.select().from(notifications)).filter((n) => n.template === "recruitInvite")).toHaveLength(0);

    const mk = leads.find((l) => l.source === "marketplace")!;
    expect(await decideLead(db, sys, mk.id, { decision: "approve", draft: "Edited request: cardboard boxes?" })).toEqual({ status: "contacted" });
    const [req] = await db.select().from(marketplaceRequests);
    expect(req).toMatchObject({ via: "sourcing", need: "Edited request: cardboard boxes?", status: "new" });

    const ap = leads.find((l) => l.source === "applicant")!;
    await decideLead(db, sys, ap.id, { decision: "approve" });
    expect((await db.select().from(notifications)).filter((n) => n.template === "recruitInvite")).toHaveLength(1);

    const call = leads.find((l) => l.source === "maps")!;
    expect(await decideLead(db, sys, call.id, { decision: "approve" })).toEqual({ status: "approved" });
    expect((await sourcingStuck(db, new Date(Date.now() + 3 * 864e5))).map((x) => x.id)).toEqual([call.id]);
    await markContacted(db, sys, call.id);
    expect((await db.select().from(sourcingLeads).where(eq(sourcingLeads.id, call.id)))[0].status).toBe("contacted");
    await expect(decideLead(db, sys, call.id, { decision: "dismiss" })).rejects.toThrow(/already decided/);
  });

  it("an undecided candidate is watched, and erasing the customer erases the drafts", async () => {
    const { c, m } = await setup();
    await sourceOutside(db, m.id, { search: null, embedder: meaning });
    expect((await sourcingStuck(db, new Date(Date.now() + 2 * 864e5))).length).toBe(2);
    await eraseCustomer(db, sys, c.org.id);
    expect((await db.select().from(sourcingLeads)).every((l) => l.draft === "[erased]")).toBe(true);
  });

  it("builds a short search term and drafts in German and English too", () => {
    expect(searchTermOf("Find a supplier for printed cardboard boxes 30x20x10, 5000 a month")).toBe("printed cardboard boxes");
    expect(searchTermOf("Cerco fornitore di pallet in legno")).toBe("pallet legno");
    const m = { need: "Laser cutting of 2 mm steel sheets", title: "Laser cutting", maxPriceEur: 5000, byDate: new Date("2027-02-01") };
    expect(draftFor("marketplace", m, { name: "Acme", country: "IT" }, "DE").text).toMatch(/^Guten Tag[\s\S]*Budget bis 5\.000,00\s€\. Bis 2027-02-01\./);
    expect(draftFor("applicant", m, { name: "Acme", country: "IT" }, "FR").text).toMatch(/^Hello,[\s\S]*apply again/);
  });
});
