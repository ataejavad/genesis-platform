import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { SALES_LINK_FEE_PCT } from "@/config/delivery-seeds";
import { events, jobOffers, jobs, orders, organizations, partnerMessages, partners, salesLinks } from "@/db/schema";
import { addOffering, confirmOffering, decideWhiteLabel } from "@/server/offerings";
import { applyPartner, decideApplication } from "@/server/partners";
import { createOrder, seedDelivery } from "@/server/projects";
import { countVisit, ensureLink, linkBoard, linkForPartner, linkSlug, linkTerms, linkTurn, publicLink, setLinkStatus, supplierShare } from "@/server/sales-links";
import { signPartner, startOrder, useTestDb } from "./helpers";

const db = useTestDb();
const javad = { type: "user", id: "javad" } as const;
const sys = { type: "system", id: "test" } as const;

/** An active supplier with one listed fixed-price package (€600, 10 days) and one monthly package (€150). */
async function supplierWithPackages(sign = true) {
  await seedDelivery(db);
  const a = await applyPartner(db, { kind: "company", name: "Pixelwerk Studio GmbH", email: "anna@pixelwerk.de", country: "DE", languages: ["de", "en"], skills: ["web"], links: ["https://www.pixelwerk.de"], consent: true });
  await decideApplication(db, javad, a.id, true, "a-long-test-password");
  if (sign) await signPartner(db, a.id);
  const [p] = await db.select().from(partners).where(eq(partners.id, a.id));
  const items = [];
  for (const card of [
    { title: "Website redesign", includes: ["audit", "5 pages"], outcome: "A website that brings quote requests", priceModel: "fixed" as const, priceEur: 600, deliveryDays: 10 },
    { title: "Website care", includes: ["updates", "backups"], outcome: "The site stays safe and current", priceModel: "monthly" as const, priceEur: 150, deliveryDays: 3 },
  ]) {
    const o = await addOffering(db, sys, p.orgId!, "en", card);
    const { item } = await confirmOffering(db, sys, p.orgId!, o.id);
    items.push(await decideWhiteLabel(db, javad, item!.id, { decision: "live", industries: [] }, { translate: false }));
  }
  return { p, items };
}

describe("sales link helpers", () => {
  it("makes a readable link name and prices at the supplier's own price", () => {
    expect(linkSlug("Pixelwerk Studio GmbH")).toBe("pixelwerk-studio");
    expect(linkSlug("Rossi & Figli S.r.l.")).toBe("rossi-figli");
    expect(linkSlug("ب")).toMatch(/^s-[0-9a-f]{6}$/);
    expect(supplierShare(600, 10)).toBe(540);
  });
});

describe("supplier sales link", () => {
  it("shows the supplier's own name and listed packages, and an order through it carries the lower share to that supplier only", async () => {
    const { p, items } = await supplierWithPackages();
    const [fixed, monthly] = items;
    // our catalogue price has our normal share on top; the link sells at the supplier's own price
    expect(fixed.priceEur).toBe(750);
    expect(linkTerms(fixed)).toEqual({ priceEur: 600, monthlyEur: 0, feePct: SALES_LINK_FEE_PCT });
    expect(linkTerms(monthly)).toEqual({ priceEur: 0, monthlyEur: 150, feePct: SALES_LINK_FEE_PCT });

    const view = await linkForPartner(db, sys, p.id);
    expect(view.link.slug).toBe("pixelwerk-studio");
    expect(view.url).toMatch(/\/l\/pixelwerk-studio$/);
    expect(view.shown).toHaveLength(2);
    expect(view.signed).toBe(true);
    // one link per supplier
    expect((await ensureLink(db, sys, p.id)).id).toBe(view.link.id);
    expect(await db.select().from(events).where(eq(events.type, "sales_link.created"))).toHaveLength(1);

    const page = await publicLink(db, "pixelwerk-studio");
    expect(page?.supplier.name).toBe("Pixelwerk Studio GmbH");
    expect(page?.packages.map((x) => x.terms.priceEur || x.terms.monthlyEur)).toEqual([600, 150]);
    await countVisit(db, page!.link.id);

    // the customer orders through the link: supplier's price, our lower share, the supplier is told at once
    const o = await createOrder(db, sys, { packageSlug: fixed.slug, source: "market", link: "pixelwerk-studio", company: "Rossi Srl", email: "info@rossi.test", country: "DE" });
    expect(o).toMatchObject({ source: "link", priceEur: 600, partnerId: p.id, feePct: SALES_LINK_FEE_PCT, salesLinkId: view.link.id, packageSlug: "room-work" });
    const msgs = await db.select().from(partnerMessages).where(eq(partnerMessages.partnerId, p.id));
    expect(msgs.some((m) => m.body.includes("Rossi Srl") && m.body.includes(`${SALES_LINK_FEE_PCT}%`))).toBe(true);

    // after contract + deposit: one job, only for this supplier, paid the price less the lower share
    const { projectId } = await startOrder(db, sys, o.id);
    const [job] = await db.select().from(jobs).where(eq(jobs.projectId, projectId));
    expect(job.payEur).toBe(supplierShare(600, SALES_LINK_FEE_PCT));
    const offers = await db.select().from(jobOffers).where(eq(jobOffers.jobId, job.id));
    expect(offers.map((x) => x.partnerId)).toEqual([p.id]);

    // the customer is now "brought by" this supplier: its next order of the supplier's package keeps the lower share
    const [after] = await db.select().from(orders).where(eq(orders.id, o.id));
    const [org] = await db.select().from(organizations).where(eq(organizations.id, after.orgId!));
    expect(org.broughtByPartnerId).toBe(p.id);
    const again = await createOrder(db, sys, { packageSlug: monthly.slug, source: "portal", orgId: org.id });
    expect(again).toMatchObject({ monthlyEur: 150, feePct: SALES_LINK_FEE_PCT, salesLinkId: null });

    // a customer we brought pays our catalogue price
    const ours = await createOrder(db, sys, { packageSlug: fixed.slug, source: "market", company: "Bianchi Spa", email: "a@bianchi.test", country: "IT" });
    expect(ours).toMatchObject({ priceEur: 750, feePct: null, salesLinkId: null });

    const board = await linkBoard(db);
    expect(board[0]).toMatchObject({ supplier: "Pixelwerk Studio GmbH", packages: 2, orders: 1, won: 1 });
    expect(board[0].link.visits).toBe(1);
  });

  it("is closed until the agreement is signed, when paused or stopped, and refuses packages of other suppliers", async () => {
    const { p, items } = await supplierWithPackages(false);
    const link = await ensureLink(db, sys, p.id);
    expect(await publicLink(db, link.slug)).toBeNull();
    await signPartner(db, p.id);
    expect(await publicLink(db, link.slug)).not.toBeNull();

    // the supplier pauses: page closed, ordering through it refused
    await setLinkStatus(db, sys, link.id, "paused", "partner", null, p.id);
    expect(await publicLink(db, link.slug)).toBeNull();
    await expect(createOrder(db, sys, { packageSlug: items[0].slug, source: "market", link: link.slug, company: "Rossi Srl", email: "info@rossi.test" })).rejects.toThrow(/not active/);
    await setLinkStatus(db, sys, link.id, "active", "partner", null, p.id);

    // our team stops it with a note; the supplier cannot turn it back on, and is told
    await expect(setLinkStatus(db, javad, link.id, "stopped", "team")).rejects.toThrow(/why/);
    await setLinkStatus(db, javad, link.id, "stopped", "team", "complaints from customers");
    await expect(setLinkStatus(db, sys, link.id, "active", "partner", null, p.id)).rejects.toThrow(/our team/);
    const msgs = await db.select().from(partnerMessages).where(eq(partnerMessages.partnerId, p.id));
    expect(msgs.some((m) => m.body.includes("complaints from customers"))).toBe(true);
    const chat = await linkTurn(db, sys, p.id, "en", "my sales link");
    expect(chat?.text).toMatch(/stopped by our team/i);
    await setLinkStatus(db, javad, link.id, "active", "team");

    // a link cannot sell another supplier's package, nor a catalogue package
    const other = await applyPartner(db, { kind: "company", name: "Other Ltd", email: "x@other.test", country: "IT", languages: ["it"], skills: ["web"], links: [], consent: true });
    await decideApplication(db, javad, other.id, true, "a-long-test-password");
    const otherLink = await ensureLink(db, sys, other.id);
    await expect(createOrder(db, sys, { packageSlug: items[0].slug, source: "market", link: otherLink.slug, company: "Rossi Srl", email: "info@rossi.test" })).rejects.toThrow(/not on that sales link/);
    expect((await db.select().from(salesLinks)).length).toBe(2);
  });

  it("answers \"my sales link\" in the supplier's chat in its language", async () => {
    const { p } = await supplierWithPackages();
    expect(await linkTurn(db, sys, p.id, "it", "quanto ho guadagnato?")).toBeNull();
    const r = await linkTurn(db, sys, p.id, "it", "il mio link di vendita");
    expect(r?.text).toContain("/l/pixelwerk-studio");
    expect(r?.text).toContain("2 pacchetti");
  });
});
