import { eq } from "drizzle-orm";
import { strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { events, invoices, marketplaceListings, roomNdas, trustChecks, trustProfiles } from "@/db/schema";
import { levelOf, ndaText } from "@/config/trust";
import { trustCopy } from "@/config/trust-copy";
import { noRegistry, type CompanyRegistry } from "@/providers/company-registry";
import { gleifRegistry } from "@/providers/company-registry/gleif";
import { addService, applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { postFile, roomFile, roomView, startMission } from "@/server/rooms";
import { badges, expiringDocuments, ndaHash, publicBadges, reviewDocument, scoreOf, scoreParts, setTrustPublic, signNda, staleReviews, submitDocument, trustBoard, trustPage, trustRefresh, verifyCompany, verifyLei, verifyVat } from "@/server/trust";
import { handleMcp } from "@/server/mcp";
import { useTestDb } from "./helpers";

const db = useTestDb();
const sys = { type: "system", id: "test" } as const;
const javad = { type: "user", id: "javad" } as const;
const DAY = 864e5;

const vies = (valid: boolean, name = "BIANCHI IMBALLAGGI SRL") => (async () => Response.json({ valid, name, countryCode: "IT", vatNumber: "01234567890" })) as unknown as typeof fetch;
const registry = (status = "ACTIVE", reg = "ISSUED"): CompanyRegistry => ({
  provider: "gleif",
  byLei: async (lei) => (lei.startsWith("5493") ? { lei, legalName: "BIANCHI IMBALLAGGI S.R.L.", country: "IT", registeredAs: "BS-123456", entityStatus: status, registrationStatus: reg, nextRenewal: new Date(Date.now() + 200 * DAY) } : null),
  search: async () => [],
});

async function customer(name = "Bianchi Imballaggi", email = "m@bianchi.test") {
  return db.transaction((tx) => createCustomer(tx, sys, { name, country: "IT", industry: "manufacturing", locale: "it", baselineEur: 4000, email, contactName: "Marco Bianchi" }, "a-long-test-password"));
}
async function supplier(name: string, email: string, services: string[]) {
  const app = await applyPartner(db, { kind: "company", name, email, country: "IT", languages: ["it"], skills: ["industry"], consent: true });
  await decideApplication(db, sys, app.id, true, "a-long-test-password");
  for (const title of services) await addService(db, sys, app.id, { title, priceModel: "fixed", priceEur: 1000, deliveryDays: 14 });
  return app.id;
}
const cust = (orgId: string) => ({ side: "customer" as const, orgId, name: "Marco Bianchi" });
const part = (partnerId: string) => ({ side: "partner" as const, partnerId, name: "Supplier person" });

describe("Trust hub · levels", () => {
  it("basic = VAT, verified = VAT + register + insurance or DURC", () => {
    expect(levelOf(new Set())).toBe("none");
    expect(levelOf(new Set(["register", "insurance"]))).toBe("none");
    expect(levelOf(new Set(["vat"]))).toBe("basic");
    expect(levelOf(new Set(["vat", "register"]))).toBe("basic");
    expect(levelOf(new Set(["vat", "register", "durc"]))).toBe("verified");
    expect(levelOf(new Set(["vat", "register", "insurance"]))).toBe("verified");
  });

  it("a company climbs from none to verified: VIES, LEI, then a document our team reads", async () => {
    const c = await customer();
    const s = { orgId: c.org.id };
    await expect(verifyVat(db, sys, s, { vat: "US123" })).rejects.toMatchObject({ code: "not_eu_vat" });
    // VIES down: nothing stored
    await expect(verifyVat(db, sys, s, { vat: "IT01234567890" }, (async () => new Response("", { status: 503 })) as unknown as typeof fetch)).rejects.toMatchObject({ code: "vies_down" });
    expect(await db.select().from(trustChecks)).toHaveLength(0);

    await verifyVat(db, sys, s, { vat: "IT 012.345.678.90" }, vies(true));
    expect((await trustPage(db, s)).level).toBe("basic");
    expect((await db.select().from(trustChecks))[0]).toMatchObject({ kind: "vat", status: "ok", ref: "IT01234567890", source: "vies" });

    await expect(verifyLei(db, sys, s, { lei: "00000000000000000000" }, registry())).rejects.toMatchObject({ code: "lei_not_found" });
    await verifyLei(db, sys, s, { lei: "5493001KJTIIGC8Y1R12" }, registry());
    expect((await trustPage(db, s)).kinds.find((k) => k.kind === "register")).toMatchObject({ state: "ok", found: expect.stringContaining("BIANCHI") });

    const doc = await submitDocument(db, sys, s, "insurance", { name: "polizza.pdf", type: "application/pdf", bytes: strToU8("%PDF insurance") }, new Date(Date.now() + 300 * DAY).toISOString().slice(0, 10));
    expect((await trustPage(db, s)).kinds.find((k) => k.kind === "insurance")!.state).toBe("pending");
    expect((await trustBoard(db)).pending.map((p) => p.id)).toEqual([doc.id]);
    expect(await db.select().from(events).where(eq(events.type, "trust.document_submitted"))).toHaveLength(1);
    await expect(submitDocument(db, sys, s, "passport", { name: "x.pdf", type: "application/pdf", bytes: strToU8("x") })).rejects.toThrow();

    await reviewDocument(db, javad, doc.id, { ok: true });
    const page = await trustPage(db, s);
    expect(page.level).toBe("verified");
    expect(page.since).toBeTruthy();
    // the stated expiry date on the upload is kept
    expect(page.kinds.find((k) => k.kind === "insurance")!.expiresAt!.slice(0, 10)).toBe(new Date(Date.now() + 300 * DAY).toISOString().slice(0, 10));
    await expect(reviewDocument(db, javad, doc.id, { ok: true })).rejects.toMatchObject({ code: "decided" });
    const changes = await db.select().from(events).where(eq(events.type, "trust.level_changed"));
    expect(changes.map((e) => e.payload.to)).toEqual(["basic", "verified"]);
  });

  it("an inactive company or a lapsed LEI does not pass; a rejected document carries our note", async () => {
    const c = await customer();
    const s = { orgId: c.org.id };
    await verifyLei(db, sys, s, { lei: "5493001KJTIIGC8Y1R12" }, registry("ACTIVE", "LAPSED"));
    expect((await trustPage(db, s)).kinds.find((k) => k.kind === "register")!.state).toBe("failed");
    const d = await submitDocument(db, sys, s, "durc", { name: "durc.pdf", type: "application/pdf", bytes: strToU8("%PDF") });
    await expect(reviewDocument(db, javad, d.id, { ok: true, expiresAt: new Date(Date.now() - DAY) })).rejects.toMatchObject({ code: "expired" });
    await reviewDocument(db, javad, d.id, { ok: false, note: "The DURC is for another company" });
    expect((await trustPage(db, s)).kinds.find((k) => k.kind === "durc")).toMatchObject({ state: "failed", note: "The DURC is for another company" });
  });

  it("the nightly job expires old checks, drops the level, and the company is emailed", async () => {
    const c = await customer();
    const s = { orgId: c.org.id };
    const t0 = new Date("2026-01-10T10:00:00Z");
    await verifyVat(db, sys, s, { vat: "IT01234567890" }, vies(true), t0);
    expect((await trustPage(db, s, t0)).level).toBe("basic");
    const later = new Date(t0.getTime() + 400 * DAY);
    // VIES does not answer on the re-check: the check runs out on its date
    const r = await trustRefresh(db, later, { fetchImpl: (async () => new Response("", { status: 503 })) as unknown as typeof fetch, registry: noRegistry() });
    expect(r.expired).toBe(1);
    expect((await trustPage(db, s, later)).level).toBe("none");
    const drop = (await db.select().from(events).where(eq(events.type, "trust.level_changed"))).at(-1)!;
    expect(drop).toMatchObject({ actor: "system:trust", payload: { from: "basic", to: "none" } });
  });

  it("asks VIES again before the check lapses, so a good company keeps its badge", async () => {
    const c = await customer();
    const s = { orgId: c.org.id };
    const t0 = new Date("2026-01-10T10:00:00Z");
    await verifyVat(db, sys, s, { vat: "IT01234567890" }, vies(true), t0);
    const before = new Date(t0.getTime() + 350 * DAY);
    const r = await trustRefresh(db, before, { fetchImpl: vies(true), registry: noRegistry() });
    expect(r.rechecked).toBe(1);
    expect((await trustPage(db, s, new Date(t0.getTime() + 400 * DAY))).level).toBe("basic");
  });

  it("watchers: unread uploads after a working day, documents about to run out", async () => {
    const c = await customer("Rossi Srl", "r@rossi.test");
    const s = { orgId: c.org.id };
    const d = await submitDocument(db, sys, s, "insurance", { name: "p.pdf", type: "application/pdf", bytes: strToU8("%PDF") });
    expect(await staleReviews(db, new Date())).toHaveLength(0);
    expect(await staleReviews(db, new Date(Date.now() + 25 * 36e5))).toHaveLength(1);
    await reviewDocument(db, javad, d.id, { ok: true, expiresAt: new Date(Date.now() + 10 * DAY) });
    expect((await expiringDocuments(db)).map((x) => x.who)).toEqual(["Rossi Srl"]);
    expect((await trustPage(db, s)).kinds.find((k) => k.kind === "insurance")!.state).toBe("expiring");
  });
});

describe("Trust hub · score from real work", () => {
  it("needs enough events, then weighs the parts", () => {
    expect(scoreOf([{ key: "payments", value: 100, n: 2 }])).toBeNull();
    expect(scoreOf([{ key: "payments", value: 100, n: 3 }])).toBe(100);
    expect(scoreOf([{ key: "onTime", value: 100, n: 2 }, { key: "rating", value: 50, n: 2 }])).toBe(Math.round((100 * 35 + 50 * 30) / 65));
  });

  it("a company is judged on paying on time", async () => {
    const c = await customer();
    const base = { orgId: c.org.id, kind: "milestone", title: "Step", netEur: 100, vatRate: 22, vatEur: 22, totalEur: 122 };
    const now = new Date();
    await db.insert(invoices).values([
      { ...base, reference: "T-1", dueAt: new Date(now.getTime() - 30 * DAY), paidAt: new Date(now.getTime() - 31 * DAY), status: "paid" },
      { ...base, reference: "T-2", dueAt: new Date(now.getTime() - 20 * DAY), paidAt: new Date(now.getTime() - 20 * DAY), status: "paid" },
      { ...base, reference: "T-3", dueAt: new Date(now.getTime() - 10 * DAY), status: "requested" },
      { ...base, reference: "T-4", dueAt: new Date(now.getTime() + 10 * DAY), status: "requested" },
    ]);
    const parts = await scoreParts(db, { orgId: c.org.id });
    expect(parts).toEqual([{ key: "payments", value: 67, n: 3 }]);
    expect(scoreOf(parts)).toBe(67);
  });
});

describe("Trust hub · rooms and NDA", () => {
  async function setup() {
    const c = await customer();
    const a = await supplier("Cartotecnica Alfa", "alfa@sup.test", ["Cardboard packaging", "Printed boxes"]);
    const b = await supplier("Beta Boxes", "beta@sup.test", ["Packaging for shipping"]);
    const m = await startMission(db, { type: "user", id: c.userId }, c.org.id, { need: "Cardboard packaging boxes 30x20x10, 5000 a month, delivered to Brescia" });
    return { c, a, b, roomId: m.roomId! };
  }

  it("each side sees the other's level, never its name", async () => {
    const { c, a, roomId } = await setup();
    await verifyVat(db, sys, { partnerId: a }, { vat: "IT09876543210" }, vies(true, "CARTOTECNICA ALFA"));
    await verifyVat(db, sys, { orgId: c.org.id }, { vat: "IT01234567890" }, vies(true));
    const vc = await roomView(db, roomId, cust(c.org.id));
    const sup = vc.members.filter((m) => m.side === "partner");
    expect(sup.map((m) => m.trust?.level).sort()).toEqual(["basic", "none"]);
    expect(JSON.stringify(vc)).not.toContain("CARTOTECNICA");
    const va = await roomView(db, roomId, part(a));
    expect(va.members.find((m) => m.side === "customer")!.trust).toMatchObject({ level: "basic" });
    expect(va.members.find((m) => m.side === "partner")!.trust).toBeNull();
    expect(JSON.stringify(va)).not.toContain("BIANCHI");
    const bs = await badges(db, { partnerIds: [a] });
    expect(bs.get(`partner:${a}`)!.level).toBe("basic");
  });

  it("confidential files open only after both sides signed the NDA; one supplier's NDA does not open another's", async () => {
    const { c, a, b, roomId } = await setup();
    const f = await postFile(db, { type: "user", id: c.userId }, roomId, cust(c.org.id), { name: "drawing.pdf", type: "application/pdf", bytes: strToU8("%PDF drawing") }, { confidential: true });
    // our team releases the file (files are always held first)
    const { decideHeld } = await import("@/server/rooms");
    await decideHeld(db, javad, f.id, { decision: "release" });
    await expect(roomFile(db, f.id, part(a))).rejects.toMatchObject({ code: "nda_required" });
    expect((await roomView(db, roomId, part(a))).messages.find((m) => m.id === f.id)!.file).toMatchObject({ locked: true, url: null, confidential: true });
    // the author's side and our team always open it
    expect((await roomFile(db, f.id, cust(c.org.id))).name).toBe("drawing.pdf");
    expect((await roomFile(db, f.id, { side: "us", name: "Javad" })).name).toBe("drawing.pdf");

    // the company signs once for every supplier of the room
    await signNda(db, sys, roomId, { side: "customer", orgId: c.org.id }, { name: "Marco Bianchi", agree: true, lang: "it" }, { ip: "1.2.3.4", ua: "test" });
    expect(await db.select().from(roomNdas)).toHaveLength(2);
    expect((await roomView(db, roomId, part(a))).nda).toEqual([expect.objectContaining({ status: "proposed", customerSigned: true, partnerSigned: false })]);
    await expect(roomFile(db, f.id, part(a))).rejects.toMatchObject({ code: "nda_required" });
    await expect(signNda(db, sys, roomId, { side: "customer", orgId: c.org.id }, { name: "Marco Bianchi", agree: false as unknown as true })).rejects.toThrow();

    await signNda(db, sys, roomId, { side: "partner", partnerId: a }, { name: "Anna Alfa", agree: true, lang: "en" });
    expect((await roomFile(db, f.id, part(a))).name).toBe("drawing.pdf");
    await expect(roomFile(db, f.id, part(b))).rejects.toMatchObject({ code: "nda_required" });
    const [row] = await db.select().from(roomNdas).where(eq(roomNdas.partnerId, a));
    expect(row).toMatchObject({ status: "active", customerSigner: "Marco Bianchi", partnerSigner: "Anna Alfa" });
    expect(row.evidence.customer).toMatchObject({ ip: "1.2.3.4", hash: ndaHash("it"), lang: "it" });
    expect(row.evidence.partner.hash).toBe(ndaHash("en"));
    // the room tells each side; supplier B never sees A's line
    const vb = await roomView(db, roomId, part(b));
    expect(vb.messages.some((m) => m.data?.event === "nda_active")).toBe(false);
    expect((await roomView(db, roomId, part(a))).messages.some((m) => m.data?.event === "nda_active")).toBe(true);
    expect((await db.select().from(events).where(eq(events.type, "room.nda_active"))).length).toBe(1);
  });

  it("the NDA text exists in every portal language", () => {
    for (const l of ["en", "it", "de", "fa"]) {
      expect(ndaText(l).body.split("\n")).toHaveLength(7);
      expect(Object.keys(trustCopy(l))).toEqual(Object.keys(trustCopy("en")));
    }
    expect(new Set(["en", "it", "de", "fa"].map(ndaHash)).size).toBe(4);
  });
});

describe("Trust hub · public and agents", () => {
  it("only a public badge of a company shows on the Marketplace and to agents; suppliers never", async () => {
    const c = await customer();
    const a = await supplier("Cartotecnica Alfa", "alfa@sup.test", ["Cardboard packaging"]);
    await verifyVat(db, sys, { orgId: c.org.id }, { vat: "IT01234567890" }, vies(true));
    await verifyVat(db, sys, { partnerId: a }, { vat: "IT09876543210" }, vies(true));
    await db.insert(marketplaceListings).values({ slug: "bianchi-x1", orgId: c.org.id, name: "Bianchi Imballaggi", country: "IT", locale: "it-it", status: "live", source: "persona" });

    expect((await publicBadges(db, [c.org.id])).get(c.org.id)).toMatchObject({ level: "basic", checks: ["vat"] });
    expect(await verifyCompany(db, { persona: "bianchi-x1" })).toMatchObject({ known: true, level: "basic", checks: [{ kind: "vat", source: "vies" }] });
    expect(await verifyCompany(db, { vat: "IT01234567890" })).toMatchObject({ known: true, company: "Bianchi Imballaggi" });
    // a supplier stays white-label: its VAT is unknown to outsiders
    expect(await verifyCompany(db, { vat: "IT09876543210" })).toMatchObject({ known: false });
    expect(JSON.stringify(await verifyCompany(db, { persona: "bianchi-x1" }))).not.toMatch(/evidence|polizza|BIANCHI IMBALLAGGI SRL/);

    await setTrustPublic(db, sys, { orgId: c.org.id }, false);
    expect(await verifyCompany(db, { persona: "bianchi-x1" })).toMatchObject({ known: false });
    expect((await publicBadges(db, [c.org.id])).size).toBe(0);
    expect((await db.select().from(trustProfiles).where(eq(trustProfiles.orgId, c.org.id)))[0].public).toBe(false);
  });

  it("MCP verify_company answers outside assistants", async () => {
    const r = (await handleMcp(db, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "verify_company", arguments: { vat: "DE123456789" } } }, { ip: "9.9.9.9" })) as { result: { content: { text: string }[] } };
    expect(JSON.parse(r.result.content[0].text)).toMatchObject({ known: false });
  });

  it("GLEIF adapter reads a record and refuses a malformed LEI without calling out", async () => {
    let calls = 0;
    const f = (async () => (calls++, Response.json({ data: { id: "5493001KJTIIGC8Y1R12", attributes: { lei: "5493001KJTIIGC8Y1R12", entity: { legalName: { name: "ACME S.P.A." }, legalAddress: { country: "IT" }, registeredAs: "MI-1", status: "ACTIVE" }, registration: { status: "ISSUED", nextRenewalDate: "2027-05-01T00:00:00Z" } } } }))) as unknown as typeof fetch;
    const g = gleifRegistry(f);
    expect(await g.byLei("bad")).toBeNull();
    expect(calls).toBe(0);
    expect(await g.byLei("5493001kjtiigc8y1r12")).toMatchObject({ legalName: "ACME S.P.A.", entityStatus: "ACTIVE", registrationStatus: "ISSUED", registeredAs: "MI-1" });
  });
});
