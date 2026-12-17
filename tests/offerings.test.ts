import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { offeringsCopy } from "@/config/offerings-copy";
import { events, offerings, orders, partners, partnerServices, whiteLabelItems } from "@/db/schema";
import { addService, applyPartner, decideApplication } from "@/server/partners";
import { createCustomer } from "@/server/portal";
import { createOrder, seedDelivery } from "@/server/projects";
import { publicOfferings } from "@/server/public-catalog";
import {
  brandTerms,
  confirmOffering,
  customerOfferingsMap,
  decideWhiteLabel,
  findPackages,
  guessProcess,
  liveWhiteLabel,
  offeringsOf,
  packTurn,
  parsePrice,
  removeOffering,
  salePrice,
  scrub,
  setOfferingPublic,
  splitItems,
  updateOffering,
  whiteLabelStuck,
} from "@/server/offerings";
import { useTestDb } from "./helpers";

const db = useTestDb();
const javad = { type: "user", id: "javad" } as const;
const sys = { type: "system", id: "test" } as const;

describe("package helpers", () => {
  it("reads price and days in our languages", () => {
    expect(parsePrice("€600 fixed, 10 days")).toEqual({ priceModel: "fixed", priceEur: 600, deliveryDays: 10 });
    expect(parsePrice("150 € al mese, 5 giorni")).toEqual({ priceModel: "monthly", priceEur: 150, deliveryDays: 5 });
    expect(parsePrice("۲۰۰ یورو ساعتی، ۳ روز")).toEqual({ priceModel: "hourly", priceEur: 200, deliveryDays: 3 });
    expect(parsePrice("su preventivo, 7 giorni")).toEqual({ priceModel: "quote", priceEur: null, deliveryDays: 7 });
    expect(parsePrice("1.200 €, 20 Tage")).toEqual({ priceModel: "fixed", priceEur: 1200, deliveryDays: 20 });
    expect(parsePrice("cheap and fast")).toBeNull();
  });

  it("splits items, prices with our share and guesses the process", () => {
    expect(splitItems("- audit\n- new design, 5 pages; SEO basics")).toEqual(["audit", "new design", "5 pages", "SEO basics"]);
    expect(salePrice(600, 20)).toBe(750);
    expect(salePrice(610, 20)).toBe(770);
    expect(guessProcess("Rifacimento sito web")).toBe("8.0");
    expect(guessProcess("Campagne Google Ads per lead")).toBe("3.0");
    expect(guessProcess("Tenuta contabilità e fatture")).toBe("9.0");
  });

  it("removes the supplier's name, brand, links, emails and phones", () => {
    const terms = brandTerms(["Pixelwerk Studio GmbH", null], ["https://www.pixelwerk.de/portfolio", "https://linkedin.com/in/x"], ["anna@pixelwerk.de"]);
    expect(terms).toContain("pixelwerk");
    expect(terms).not.toContain("studio");
    expect(terms).not.toContain("linkedin");
    const r = scrub("Pixelwerk® redesign by Pixelwerk Studio GmbH, see www.pixelwerk.de or call +49 30 1234 5678, anna@pixelwerk.de. 5 pages in 10 days", terms);
    expect(r.text).not.toMatch(/pixelwerk|@|\+49|®/i);
    expect(r.text).toContain("5 pages in 10 days");
    expect(r.found.length).toBeGreaterThanOrEqual(4);
    expect(scrub("Website with 5 pages, €600", terms).found).toEqual([]);
    expect(scrub("Anna support at anna@pixelwerk.de", brandTerms(["Anna Weber"])).text).toBe("support");
  });
});

async function supplier(name = "Pixelwerk Studio GmbH", email = "anna@pixelwerk.de") {
  const a = await applyPartner(db, { kind: "company", name, email, country: "DE", languages: ["de", "en"], skills: ["web"], links: ["https://www.pixelwerk.de"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  const [p] = await db.select().from(partners).where(eq(partners.id, a.id));
  return p;
}

/** One chat turn: the company's message after the assistant's last text. */
async function say(orgId: string, text: string, last: string | undefined, lang = "en") {
  const r = await packTurn(db, sys, orgId, lang, text, last);
  if (!r) throw new Error(`not a packaging turn: ${text}`);
  return r;
}

describe("supplier packages → white-label catalogue", () => {
  it("builds cards with the Persona in the chat, confirms them and lists them without the supplier after our check", async () => {
    await seedDelivery(db);
    const p = await supplier();
    await addService(db, sys, p.id, { title: "Pixelwerk website redesign", skills: ["web"], priceModel: "fixed", priceEur: 600, deliveryDays: 10 });
    const c = offeringsCopy("en");

    // not a packaging message: the normal chat answers
    expect(await packTurn(db, sys, p.orgId!, "en", "how much did I earn?", undefined)).toBeNull();

    // the price list row becomes a draft card; the Persona asks what is missing, one question at a time
    let r = await say(p.orgId!, c.ask, undefined);
    expect(r.text).toContain(c.intro.replace("{n}", "1"));
    expect(r.text.endsWith(c.q.includes.replace("{t}", "Pixelwerk website redesign"))).toBe(true);
    r = await say(p.orgId!, "audit of the old site\n5 pages new design\ncontact form to email, see pixelwerk.de", r.text);
    expect(r.text.endsWith(c.q.outcome.replace("{t}", "Pixelwerk website redesign"))).toBe(true);
    r = await say(p.orgId!, "A modern Pixelwerk-quality website that brings quote requests", r.text);
    expect(r.cards).toEqual([{ type: "choices", options: [c.skip] }]);
    r = await say(p.orgId!, c.skip, r.text);
    expect(r.text).toBe(c.done.supplier);
    const card = r.cards[0];
    expect(card.type).toBe("offerings");
    if (card.type !== "offerings") return;
    expect(card.data[0]).toMatchObject({ title: "Pixelwerk website redesign", missing: [], status: "draft", price: "€600 one-off · 10d" });

    // asking again does not duplicate the card
    r = await say(p.orgId!, c.ask, undefined);
    expect(await offeringsOf(db, p.orgId!)).toHaveLength(1);

    // the supplier's yes: price list row kept, white-label draft without its name, our share added
    const { item } = await confirmOffering(db, sys, p.orgId!, card.data[0].id);
    expect(item).not.toBeNull();
    expect(item!.status).toBe("draft");
    expect(item!.priceEur).toBe(750);
    // "brings quote requests" → marketing & sales
    expect(item!.group).toBe("sales");
    const all = JSON.stringify([item!.name, item!.outcome, item!.includes]);
    expect(all).not.toMatch(/pixelwerk/i);
    expect(item!.leaks.join(" ")).toMatch(/pixelwerk/i);
    expect(await db.select().from(partnerServices).where(eq(partnerServices.partnerId, p.id))).toHaveLength(1);
    const ev = await db.select().from(events).where(eq(events.type, "white_label.drafted"));
    expect(ev).toHaveLength(1);
    expect(ev[0].payload).toMatchObject({ supplier: "Pixelwerk Studio GmbH", priceEur: 750 });

    // not on the site before our check; ops-watch flags it after a working day
    expect(await liveWhiteLabel(db)).toHaveLength(0);
    expect(await whiteLabelStuck(db, new Date(Date.now() + 25 * 3600e3))).toHaveLength(1);

    // our check: a name typed back in blocks publishing
    await expect(decideWhiteLabel(db, javad, item!.id, { decision: "live", name: "Pixelwerk redesign" }, { translate: false })).rejects.toThrow(/supplier/);
    const live = await decideWhiteLabel(db, javad, item!.id, { decision: "live", name: "Website redesign that brings requests", industries: [] }, { translate: false });
    expect(live.status).toBe("live");

    // agent-readable everywhere buyers' agents look
    const cards = await findPackages(db, "https://x.test", "Legend Partner", { country: "DE", text: "website" });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ id: live.slug, kind: "package", offer: { currency: "EUR", setupEur: 750 }, provider: { name: "Legend Partner", accountable: true } });
    expect(JSON.stringify(cards)).not.toMatch(/pixelwerk/i);
    expect((await findPackages(db, "", "LP", { country: "IT" }))).toHaveLength(0);
    expect((await publicOfferings(db)).packages).toHaveLength(1);

    // an order of the package goes to that supplier only, at our price
    const o = await createOrder(db, sys, { packageSlug: live.slug, source: "market", company: "Rossi Srl", email: "info@rossi.test", country: "DE" });
    const [row] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(row).toMatchObject({ packageSlug: "room-work", priceEur: 750, partnerId: p.id, itemSlug: live.slug, days: 10 });

    // a change by the supplier sends it back to our check (off the site until then)
    await updateOffering(db, sys, p.orgId!, card.data[0].id, { priceEur: 700 });
    await confirmOffering(db, sys, p.orgId!, card.data[0].id);
    const [again] = await db.select().from(whiteLabelItems).where(eq(whiteLabelItems.id, item!.id));
    expect(again).toMatchObject({ status: "draft", priceEur: 880, note: "changed by the supplier: was live" });
    expect(await liveWhiteLabel(db)).toHaveLength(0);

    // the supplier removes it: it leaves our catalogue
    await decideWhiteLabel(db, javad, item!.id, { decision: "live", name: "Website redesign that brings requests" }, { translate: false });
    await removeOffering(db, sys, p.orgId!, card.data[0].id);
    expect(await liveWhiteLabel(db)).toHaveLength(0);
  });

  it("will not confirm an incomplete supplier card", async () => {
    const p = await supplier("Rete Uno Srl", "ciao@reteuno.it");
    const c = offeringsCopy("it");
    let r = await say(p.orgId!, c.ask, undefined, "it");
    expect(r.text).toBe(c.first);
    r = await say(p.orgId!, "Cablaggio rete ufficio", r.text, "it");
    expect(r.text.endsWith(c.q.includes.replace("{t}", "Cablaggio rete ufficio"))).toBe(true);
    const [o] = await db.select().from(offerings).where(eq(offerings.orgId, p.orgId!));
    await expect(confirmOffering(db, sys, p.orgId!, o.id)).rejects.toThrow(/missing/);
    // a price answer that cannot be read is asked again
    await updateOffering(db, sys, p.orgId!, o.id, { includes: ["cavi"], outcome: "Rete stabile" });
    const ask = c.q.price.replace("{t}", "Cablaggio rete ufficio");
    r = await say(p.orgId!, "dipende", ask, "it");
    expect(r.text.startsWith(c.priceAgain)).toBe(true);
    r = await say(p.orgId!, "900 €, 4 giorni", ask, "it");
    expect((await offeringsOf(db, p.orgId!))[0]).toMatchObject({ priceEur: 900, deliveryDays: 4 });
  });
});

describe("customer packages → analysis", () => {
  it("customers' confirmed packages are mapped by process and never listed", async () => {
    const { org } = await db.transaction((tx) => createCustomer(tx, sys, { name: "Termo Rossi", country: "IT", industry: "installers", locale: "it", email: "rossi@termo.test", contactName: "Marco" }, "a-long-test-password"));
    const c = offeringsCopy("it");
    let r = await say(org.id, c.ask, undefined, "it");
    r = await say(org.id, "Manutenzione caldaie", r.text, "it");
    r = await say(org.id, "controllo annuale, pulizia, libretto", r.text, "it");
    r = await say(org.id, "Caldaia sicura e a norma", r.text, "it");
    r = await say(org.id, "famiglie e condomini", r.text, "it");
    expect(r.text).toBe(c.done.customer);
    const [o] = await offeringsOf(db, org.id);
    const done = await confirmOffering(db, sys, org.id, o.id);
    expect(done.item).toBeNull();
    const map = await customerOfferingsMap(db);
    expect(map.total).toBe(1);
    expect(map.byProcess).toEqual([["10.0", 1]]);
    expect(map.rows[0]).toMatchObject({ company: "Termo Rossi", title: "Manutenzione caldaie", forWhom: "famiglie e condomini" });
    expect(await db.select().from(whiteLabelItems)).toHaveLength(0);
    // private until the customer shows it to outside AI assistants
    expect(await findPackages(db, "", "LP", { country: "IT" })).toHaveLength(0);
    await setOfferingPublic(db, sys, org.id, o.id, true);
    const cards = await findPackages(db, "https://x.test", "Legend Partner", { country: "IT", text: "caldaie" });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ id: `cp-${o.id}`, kind: "company_package", provider: { name: "Termo Rossi", country: "IT" }, contact: { via: "Legend Partner" } });
    expect(await findPackages(db, "", "LP", { country: "DE" })).toHaveLength(0);
    expect((await publicOfferings(db)).packages).toHaveLength(1);
    // an edit hides it again until it is confirmed and shown again
    await updateOffering(db, sys, org.id, o.id, { outcome: "Caldaia sicura, a norma, senza sorprese" });
    expect(await findPackages(db, "", "LP")).toHaveLength(0);
    await expect(setOfferingPublic(db, sys, org.id, o.id, true)).rejects.toThrow();
    const ev = await db.select().from(events).where(eq(events.type, "offering.visibility"));
    expect(ev).toHaveLength(1);
  });

  it("a supplier cannot show its own package to outside agents (we offer it white-label)", async () => {
    const p = await supplier();
    const [o] = await db.insert(offerings).values({ orgId: p.orgId!, source: "test", createdBy: "test", partnerId: p.id, side: "supplier", title: "Sito web", includes: ["5 pagine"], outcome: "Più richieste", priceModel: "fixed", priceEur: 600, deliveryDays: 10, lang: "it", status: "confirmed" }).returning();
    await expect(setOfferingPublic(db, sys, p.orgId!, o.id, true)).rejects.toThrow(/white-label/);
  });
});
