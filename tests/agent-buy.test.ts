import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { agentOrders, events, notifications, orders, organizations, webhookDeliveries } from "@/db/schema";
import { agentCancel, agentInput, confirmAgentOrder, createBuyKey, declineAgentOrder, expireAgentOrders, getAgentOrder, pendingAgentOrders, queueWebhook, requestOrder, revokeBuyKey, sendWebhooks } from "@/server/agent-buy";
import { authenticateAgent } from "@/server/api-keys";
import { createCustomer } from "@/server/portal";
import { notifyEvent } from "@/server/notify";
import { seedDelivery } from "@/server/projects";
import { startOrder, useTestDb } from "./helpers";

const db = useTestDb();
const person = { type: "user", id: "owner" } as const;
const DAY = 864e5;

async function company() {
  await seedDelivery(db);
  const c = await db.transaction((tx) => createCustomer(tx, person, { name: "Verdi Snc", country: "IT", industry: "installers", locale: "en", email: "verdi@example.com", contactName: "Luca Verdi" }, "a-long-test-password"));
  return c.org.id;
}

describe("order loop C: an outside agent buys for a company", () => {
  it("refuses keys with bad caps or a private webhook, and limits keys per company", async () => {
    const orgId = await company();
    await expect(createBuyKey(db, person, orgId, { name: "Procurement bot", perOrderEur: 500, perMonthEur: 100 })).rejects.toThrow(/monthly cap/);
    await expect(createBuyKey(db, person, orgId, { name: "Procurement bot", perOrderEur: 500, perMonthEur: 1000, webhookUrl: "http://example.com/x" })).rejects.toThrow();
    await expect(createBuyKey(db, person, orgId, { name: "Procurement bot", perOrderEur: 500, perMonthEur: 1000, webhookUrl: "https://127.0.0.1/x" })).rejects.toThrow();
    for (let i = 0; i < 3; i++) await createBuyKey(db, person, orgId, { name: `bot ${i}`, perOrderEur: 500, perMonthEur: 1000 });
    await expect(createBuyKey(db, person, orgId, { name: "bot 4", perOrderEur: 500, perMonthEur: 1000 })).rejects.toThrow(/at most 3/);
  });

  it("checks caps, waits for a person, then follows the normal order; webhooks are signed", async () => {
    const orgId = await company();
    const k = await createBuyKey(db, person, orgId, { name: "Procurement bot", perOrderEur: 500, perMonthEur: 800, webhookUrl: "https://agent.example.com/hook" });
    expect(k.webhookSecret).toMatch(/^whsec_/);
    const auth = await authenticateAgent(db, `Bearer ${k.key}`, "orders:buy");
    await expect(authenticateAgent(db, `Bearer ${k.key}`, "market:act")).rejects.toThrow(/scope/);

    await expect(requestOrder(db, auth, { packageSlug: "no-such-thing" })).rejects.toThrow(/no such package/);
    const r = await requestOrder(db, auth, { packageSlug: "lead-crm", note: "CRM for the sales team", idempotencyKey: "po-1" });
    expect(r).toMatchObject({ status: "awaiting_confirmation", order: null });
    const again = await requestOrder(db, auth, { packageSlug: "lead-crm", idempotencyKey: "po-1" });
    expect(again).toMatchObject({ id: r.id, duplicate: true });
    // the month cap counts what is still waiting
    await expect(requestOrder(db, auth, { packageSlug: "lead-crm", idempotencyKey: "po-2" })).rejects.toThrow(/monthly cap/);

    // the company's people get an email; nothing was ordered yet
    const [asked] = await db.select().from(events).where(eq(events.type, "agent.order_requested"));
    await notifyEvent(db, asked);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "agentOrderConfirm"));
    expect(mail.body).toContain("Procurement bot");
    expect(await db.select().from(orders)).toHaveLength(0);
    expect((await pendingAgentOrders(db, orgId)).map((p) => p.id)).toEqual([r.id]);

    // a person confirms: a normal order with the terms accepted by them
    const { orderId } = await confirmAgentOrder(db, person, orgId, r.id, { ip: "203.0.113.5", ua: "test", locale: "en" });
    const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(o).toMatchObject({ source: "agent", orgId });
    expect(o.terms?.ip).toBe("203.0.113.5");
    await expect(confirmAgentOrder(db, person, orgId, r.id)).rejects.toThrow(/confirmed/);
    const s = await getAgentOrder(db, auth, r.id);
    expect(["awaiting_payment", "awaiting_signature"]).toContain(s.status);
    await expect(agentInput(db, auth, r.id, { label: "x", text: "y" })).rejects.toThrow(/not started|waits/);

    // the confirmation goes to the webhook, signed
    const [conf] = await db.select().from(events).where(eq(events.type, "agent.order_confirmed"));
    expect(await queueWebhook(db, conf)).toBe(true);
    const calls: { url: string; init: RequestInit }[] = [];
    const ok = (async (url: string, init: RequestInit) => (calls.push({ url, init }), new Response("ok"))) as unknown as typeof fetch;
    const now = new Date();
    expect(await sendWebhooks(db, ok, now)).toBe(1);
    const sig = String((calls[0].init.headers as Record<string, string>)["x-lp-signature"]);
    const t = Math.floor(now.getTime() / 1000);
    expect(sig).toBe(`t=${t},v1=${createHmac("sha256", k.webhookSecret!).update(`${t}.${calls[0].init.body}`).digest("hex")}`);
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ type: "agent.order_confirmed", order: { id: r.id } });
  });

  it("retries a failing webhook 5 times, declines, cancels while pending and closes unconfirmed requests after 7 days", async () => {
    const orgId = await company();
    const k = await createBuyKey(db, person, orgId, { name: "bot", perOrderEur: 5000, perMonthEur: 50000, webhookUrl: "https://agent.example.com/hook" });
    const auth = await authenticateAgent(db, `Bearer ${k.key}`, "orders:buy");
    const a = await requestOrder(db, auth, { packageSlug: "lead-crm" });
    await declineAgentOrder(db, person, orgId, a.id);
    const [declined] = await db.select().from(events).where(eq(events.type, "agent.order_declined"));
    await queueWebhook(db, declined);
    const down = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    for (let i = 0; i < 5; i++) await sendWebhooks(db, down);
    const [d] = await db.select().from(webhookDeliveries);
    expect(d).toMatchObject({ status: "failed", attempts: 5, lastError: "HTTP 500" });

    const b = await requestOrder(db, auth, { packageSlug: "lead-crm" });
    expect(await agentCancel(db, auth, b.id, {})).toMatchObject({ status: "declined" });

    const c = await requestOrder(db, auth, { packageSlug: "lead-crm" });
    expect(await expireAgentOrders(db, new Date(Date.now() + 6 * DAY))).toBe(0);
    expect(await expireAgentOrders(db, new Date(Date.now() + 8 * DAY))).toBe(1);
    expect((await db.select().from(agentOrders).where(eq(agentOrders.id, c.id)))[0].status).toBe("expired");

    // a revoked key stops at once, and its open requests go with it
    const e2 = await requestOrder(db, auth, { packageSlug: "lead-crm" });
    await revokeBuyKey(db, person, orgId, k.id);
    await expect(authenticateAgent(db, `Bearer ${k.key}`, "orders:buy")).rejects.toThrow(/revoked/);
    expect((await db.select().from(agentOrders).where(eq(agentOrders.id, e2.id)))[0].status).toBe("declined");
    // demo flag check keeps the org real in this test
    expect((await db.select().from(organizations).where(eq(organizations.id, orgId)))[0].demo).toBe(false);
  });

  it("once paid, the agent sees the stage and gives material like a person", async () => {
    const orgId = await company();
    const k = await createBuyKey(db, person, orgId, { name: "bot", perOrderEur: 5000, perMonthEur: 50000 });
    const auth = await authenticateAgent(db, `Bearer ${k.key}`, "orders:buy");
    const r = await requestOrder(db, auth, { packageSlug: "lead-crm" });
    const { orderId } = await confirmAgentOrder(db, person, orgId, r.id, { locale: "en" });
    await db.update(orders).set({ email: "verdi@example.com" }).where(eq(orders.id, orderId));
    await startOrder(db, person, orderId);
    const s = await getAgentOrder(db, auth, r.id);
    expect(["needs_input", "team", "in_progress"]).toContain(s.status);
    const needs = s.order && "needs" in s.order ? (s.order.needs ?? []) : [];
    if (s.status === "needs_input" && needs.length) {
      const after = await agentInput(db, auth, r.id, { label: needs[0], text: "Our CRM is HubSpot, 3 sales people." });
      expect(after.order && "needs" in after.order ? after.order.needs : []).not.toContain(needs[0]);
    }
  });
});
