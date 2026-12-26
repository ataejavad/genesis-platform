import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { contracts, events, invoices, notifications, orders, organizations, servicePackages } from "@/db/schema";
import { AUTO_CONTRACT, autoContract, sendContract, setContractMode, startWithoutContract } from "@/server/contracts";
import { notifyEvent } from "@/server/notify";
import { createOrder, customerOrders, seedDelivery } from "@/server/projects";
import { setSwitch } from "@/server/switches";
import { javad, useTestDb } from "./helpers";

/*
 * Funnel review 2026-12-26: a buyer who orders on the site gets an account and a confirmation at once;
 * contracts go by themselves only behind Javad's switch; direct-purchase packages and single customers skip the contract.
 */
const db = useTestDb();
const market = { type: "system", id: "marketplace" } as const;
const noFetch = (async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;

async function order(email: string, extra: Record<string, unknown> = {}) {
  await seedDelivery(db);
  return createOrder(db, market, { packageSlug: "followup-agent", source: "market", company: "Vetreria Verdi", email, country: "IT", industry: "glass", locale: "it", termsAccepted: true, ...extra }, { ip: "203.0.113.9", ua: "test" });
}

const orderEvent = async (id: string) => (await db.select().from(events).where(and(eq(events.type, "order.created"), eq(events.subjectId, id))))[0];
const mails = (template: string) => db.select().from(notifications).where(eq(notifications.template, template as never));

describe("order funnel", () => {
  it("opens the account at once and sends one confirmation with the set-password link", async () => {
    const o = await order("anna@verdi.test");
    expect(o.orgId).toBeTruthy();
    expect(o.terms?.version).toBe("IT-2026.2");
    expect(o.terms?.ip).toBe("203.0.113.9");
    expect(o.terms?.text).toBe("Accetto le condizioni di servizio e l'accordo sul trattamento dei dati (DPA).");
    const created = await db.select().from(events).where(eq(events.type, "customer.created"));
    expect(created).toHaveLength(1);
    await notifyEvent(db, created[0]);
    expect(await mails("invite")).toHaveLength(0);
    await notifyEvent(db, await orderEvent(o.id));
    const [mail] = await mails("orderReceivedNew");
    expect(mail.email).toBe("anna@verdi.test");
    expect(mail.locale).toBe("it");
    expect(mail.body).toContain("/welcome?token=");
    expect(mail.body).toContain("contratto");
    expect(await customerOrders(db, o.orgId!, "it")).toEqual([expect.objectContaining({ id: o.id, status: "new" })]);
  });

  it("puts a returning buyer's order on its company and the contract finds it", async () => {
    const first = await order("luca@verdi.test");
    const again = await order("luca@verdi.test");
    expect(again.orgId).toBe(first.orgId);
    expect(await db.select().from(organizations).where(eq(organizations.kind, "customer"))).toHaveLength(1);
    await notifyEvent(db, await orderEvent(again.id));
    const [mail] = await mails("orderReceived");
    expect(mail.body).toContain("/portal/services");
    const sent = await sendContract(db, javad, again.id, noFetch);
    expect(sent.orgId).toBe(first.orgId);
    expect(sent.password).toBe("");
  });

  it("sends nothing to the customer for an order Javad types in from the CRM", async () => {
    await seedDelivery(db);
    const o = await createOrder(db, javad, { packageSlug: "followup-agent", source: "crm", company: "Vetreria Neri", email: "n@neri.test", country: "IT", locale: "it" });
    await notifyEvent(db, await orderEvent(o.id));
    expect(await mails("orderReceived")).toHaveLength(0);
    expect(await mails("orderReceivedNew")).toHaveLength(0);
  });

  it("sends the contract by itself only when the switch is on", async () => {
    const o = await order("off@verdi.test");
    expect(await autoContract(db, o.id, noFetch)).toEqual({ skipped: "switched off" });
    await setSwitch(db, javad, AUTO_CONTRACT, true);
    const r = await autoContract(db, o.id, noFetch);
    expect(r).toHaveProperty("contractId");
    const [after] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(after.status).toBe("contract");
    expect(await autoContract(db, o.id, noFetch)).toEqual({ skipped: "not a new order" });
  });

  it("starts a direct-purchase package without a contract and asks for the first payment", async () => {
    await seedDelivery(db);
    await setContractMode(db, javad, "followup-agent", "direct");
    const o = await order("direct@verdi.test");
    await notifyEvent(db, await orderEvent(o.id));
    const [mail] = await mails("orderReceivedNew");
    expect(mail.body).toContain("senza contratto separato");
    const r = await autoContract(db, o.id, noFetch);
    expect(r).toHaveProperty("direct");
    const [after] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(after.status).toBe("signed");
    expect(after.noContract).toBe("package");
    expect(after.contractId).toBeNull();
    expect(await db.select().from(contracts)).toHaveLength(0);
    const [dep] = await db.select().from(invoices).where(and(eq(invoices.orderId, o.id), eq(invoices.kind, "deposit")));
    expect(dep.netEur).toBe(after.depositEur);
    expect(dep.netEur).toBeGreaterThan(0);
  });

  it("waits for Javad when a direct package order has no accepted terms", async () => {
    await seedDelivery(db);
    await db.update(servicePackages).set({ contractMode: "direct" }).where(eq(servicePackages.slug, "followup-agent"));
    const o = await order("noterms@verdi.test", { termsAccepted: undefined });
    expect(await autoContract(db, o.id, noFetch)).toEqual({ skipped: "no terms accepted at checkout: Javad decides" });
  });

  it("lets Javad start one customer's order without a contract", async () => {
    const o = await order("person@verdi.test");
    await startWithoutContract(db, javad, o.id, "person");
    const [after] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(after).toMatchObject({ status: "signed", noContract: "person" });
    await expect(startWithoutContract(db, javad, o.id, "person")).rejects.toThrow(/already handled/);
    await expect(setContractMode(db, javad, "room-work", "direct")).rejects.toThrow(/own contract/);
    // no ticked terms (an order typed in from the CRM): no payment request without a contract
    const crm = await createOrder(db, javad, { packageSlug: "followup-agent", source: "crm", company: "Vetreria Neri", email: "n@neri.test", country: "IT", locale: "it" });
    await expect(startWithoutContract(db, javad, crm.id, "person")).rejects.toThrow(/ticked the terms/);
  });
});
