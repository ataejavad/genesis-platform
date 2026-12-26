import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { events, invoices, notifications, orders, paymentEvents, paymentMethods } from "@/db/schema";
import { type PaymentEvent, paymentsFromEnv, withOnline } from "@/providers/payments";
import { mockOnline, signMock } from "@/providers/payments/mock-online";
import { signStripe, stripeAdapter, verifyStripeSignature } from "@/providers/payments/stripe";
import { setContractMode } from "@/server/contracts";
import { requestInvoice } from "@/server/finance";
import { notifyEvent } from "@/server/notify";
import { autoCharge, checkPayToken, handlePaymentEvents, invoiceForOrder, LIVE_SWITCH, onlineState, orderPayUrl, payLink, payPage, removeMethod, setOnlineLimit, startCheckout } from "@/server/payments";
import { createOrder, seedDelivery } from "@/server/projects";
import { setSwitch } from "@/server/switches";
import { javad, useTestDb } from "./helpers";

/*
 * Online payment (Javad 2026-12-26): small amounts paid on the site, the webhook marks the request paid and starts the
 * project, a saved card pays the next milestones and monthly fees; large amounts stay bank transfer.
 */
process.env.PAYMENTS_PROVIDER = "mock-online";
const db = useTestDb();
const market = { type: "system", id: "marketplace" } as const;

async function directOrder(email = "anna@verdi.test") {
  await seedDelivery(db);
  await setContractMode(db, javad, "followup-agent", "direct");
  return createOrder(db, market, { packageSlug: "followup-agent", source: "market", company: "Vetreria Verdi", email, country: "IT", industry: "glass", locale: "it", termsAccepted: true }, { ip: "203.0.113.9", ua: "test" });
}

const webhook = (evs: Partial<PaymentEvent>[]) => {
  const body = JSON.stringify({ events: evs.map((e, n) => ({ eventId: `evt_${n}_${Math.random()}`, kind: "paid", reference: null, payRef: "pi_1", amountEur: null, currency: "eur", via: "online", saved: null, reason: null, ...e })) });
  return paymentsFromEnv().online!.parseWebhook(body, new Headers({ "x-mock-signature": signMock(body) }));
};

describe("online payment", () => {
  it("lets a direct buyer pay at once; the webhook marks it paid and starts the project", async () => {
    const o = await directOrder();
    const url = await orderPayUrl(db, o.id);
    expect(url).toMatch(/\/pay\/order\/.+\?s=/);
    const r = await invoiceForOrder(db, o.id);
    expect(r.invoiceId).toBeTruthy();
    const page = await payPage(db, r.invoiceId!);
    expect(page!.lang).toBe("it");
    expect(page!.offer.canPay).toBe(true);
    expect(page!.offer.testMode).toBe(true);
    const go = await startCheckout(db, r.invoiceId!, { save: true, ip: "203.0.113.9" });
    expect(go).toContain(`mock=${page!.invoice.reference}`);

    const evs = await webhook([{ reference: page!.invoice.reference, amountEur: page!.invoice.totalEur, saved: { customerRef: "cus_1", methodRef: "pm_1", label: "Visa •••• 4242" } }]);
    expect(await handlePaymentEvents(db, "mock-online", evs!)).toEqual(["paid"]);
    const [inv] = await db.select().from(invoices).where(eq(invoices.id, r.invoiceId!));
    expect(inv).toMatchObject({ status: "paid", paidVia: "online", payProvider: "mock-online", payRef: "pi_1" });
    const [ord] = await db.select().from(orders).where(eq(orders.id, o.id));
    expect(ord.status).toBe("converted");
    expect(ord.projectId).toBeTruthy();
    const [card] = await db.select().from(paymentMethods);
    expect(card).toMatchObject({ orgId: inv.orgId, label: "Visa •••• 4242", status: "active" });
    expect(card.consent?.text).toContain("carta");

    // the provider sends the same event again: handled once
    expect(await handlePaymentEvents(db, "mock-online", evs!)).toEqual(["duplicate"]);
    // a paid deposit gets no separate receipt: the project-started email covers it
    const [paid] = await db.select().from(events).where(and(eq(events.type, "invoice.paid"), eq(events.subjectId, inv.id)));
    await notifyEvent(db, paid);
    expect(await db.select().from(notifications).where(eq(notifications.template, "paymentReceived"))).toHaveLength(0);
  });

  it("refuses bad signatures and flags money that does not fit", async () => {
    const o = await directOrder();
    const { invoiceId } = await invoiceForOrder(db, o.id);
    const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId!));
    expect(await paymentsFromEnv().online!.parseWebhook('{"events":[]}', new Headers({ "x-mock-signature": "nope" }))).toBeNull();
    const evs = await webhook([{ reference: inv.reference, amountEur: inv.totalEur - 1 }, { reference: "LP-UNKNOWN", amountEur: 5 }]);
    expect(await handlePaymentEvents(db, "mock-online", evs!)).toEqual(["amount_mismatch", "unmatched"]);
    expect((await db.select().from(invoices).where(eq(invoices.id, inv.id)))[0].status).toBe("requested");
    expect(await db.select().from(events).where(eq(events.type, "payment.unmatched"))).toHaveLength(2);
    expect((await db.select().from(paymentEvents)).map((e) => e.outcome).sort()).toEqual(["amount_mismatch", "unmatched"]);
  });

  it("keeps large amounts on bank transfer and mails the pay link for small ones", async () => {
    const o = await directOrder();
    const { invoiceId } = await invoiceForOrder(db, o.id);
    const [inv] = await db.select().from(invoices).where(eq(invoices.id, invoiceId!));
    const [requested] = await db.select().from(events).where(and(eq(events.type, "invoice.requested"), eq(events.subjectId, inv.id)));
    await notifyEvent(db, requested);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "invoiceOnline"));
    expect(mail.body).toContain(`/pay/${inv.id}?s=`);

    await setOnlineLimit(db, javad, Math.floor(inv.totalEur) - 1);
    const page = await payPage(db, inv.id);
    expect(page!.offer).toMatchObject({ canPay: false, overLimit: true });
    await expect(startCheckout(db, inv.id, { save: false })).rejects.toThrow(/bank transfer/);

    // bank transfer only: the email still opens this request's own pay page (no sign-in), not the portal
    await db.delete(notifications);
    await notifyEvent(db, requested);
    const [bank] = await db.select().from(notifications).where(eq(notifications.template, "invoice"));
    expect(bank.body).toContain(`/pay/${inv.id}?s=`);
    expect(bank.body).not.toContain("/portal/billing");
  });

  it("charges a saved card for the monthly fee; a declined card gets a pay link", async () => {
    const o = await directOrder();
    const { invoiceId } = await invoiceForOrder(db, o.id);
    const [dep] = await db.select().from(invoices).where(eq(invoices.id, invoiceId!));
    await db.insert(paymentMethods).values({ orgId: dep.orgId, provider: "mock-online", customerRef: "cus_1", methodRef: "pm_1", label: "Visa •••• 4242" });
    const sub = await db.transaction((tx) => requestInvoice(tx, { type: "system", id: "billing" }, { orgId: dep.orgId, kind: "subscription", title: "Follow-up · 2027-01", netEur: 99, period: "2027-01" }));
    expect(await autoCharge(db, dep.id)).toEqual({ skipped: "first payment: the customer pays on the page" });
    expect(await autoCharge(db, sub!.id)).toEqual({ paid: true });
    expect((await db.select().from(invoices).where(eq(invoices.id, sub!.id)))[0]).toMatchObject({ status: "paid", paidVia: "saved" });
    // the monthly fee paid by the saved card gets a receipt (business not registered yet, so no legal invoice email)
    const [subPaid] = await db.select().from(events).where(and(eq(events.type, "invoice.paid"), eq(events.subjectId, sub!.id)));
    await notifyEvent(db, subPaid);
    const [receipt] = await db.select().from(notifications).where(eq(notifications.template, "paymentReceived"));
    expect(receipt.body).toContain(sub!.reference);

    const declined = withOnline("mock-online", { ...mockOnline, chargeSaved: async () => ({ ref: "pi_x", status: "failed", reason: "card_declined" }) });
    const next = await db.transaction((tx) => requestInvoice(tx, { type: "system", id: "billing" }, { orgId: dep.orgId, kind: "subscription", title: "Follow-up · 2027-02", netEur: 99, period: "2027-02" }));
    // the request email is skipped while the saved card is about to pay
    const [req] = await db.select().from(events).where(and(eq(events.type, "invoice.requested"), eq(events.subjectId, next!.id)));
    await notifyEvent(db, req);
    expect(await db.select().from(notifications).where(eq(notifications.template, "invoiceOnline"))).toHaveLength(0);
    expect(await autoCharge(db, next!.id, declined)).toEqual({ failed: "card_declined" });
    const [failed] = await db.select().from(events).where(eq(events.type, "invoice.charge_failed"));
    await notifyEvent(db, failed);
    const [mail] = await db.select().from(notifications).where(eq(notifications.template, "chargeFailed"));
    expect(mail.body).toContain(`/pay/${next!.id}?s=`);
    // not charged again by itself; the customer can remove the card
    expect(await autoCharge(db, next!.id)).toEqual({ skipped: "not open" });
    const [card] = await db.select().from(paymentMethods);
    await removeMethod(db, javad, dep.orgId, card.id);
    expect((await db.select().from(paymentMethods))[0].status).toBe("removed");
  });

  it("signs pay links and refuses a live key until Javad switches live payments on", async () => {
    const link = payLink("00000000-0000-0000-0000-000000000001");
    const token = new URL(link).searchParams.get("s");
    expect(checkPayToken("i", "00000000-0000-0000-0000-000000000001", token)).toBe(true);
    expect(checkPayToken("i", "00000000-0000-0000-0000-000000000002", token)).toBe(false);
    expect(checkPayToken("o", "00000000-0000-0000-0000-000000000001", token)).toBe(false);
    const live = withOnline("stripe", stripeAdapter("sk_live_x", "whsec_x"));
    expect((await onlineState(db, live)).on).toBe(false);
    await setSwitch(db, javad, LIVE_SWITCH, true);
    expect(await onlineState(db, live)).toMatchObject({ on: true, testMode: false });
  });
});

describe("stripe adapter", () => {
  const secret = "whsec_test";
  it("checks the Stripe-Signature header (v1 HMAC, 5 minute tolerance)", () => {
    const body = '{"id":"evt_1"}';
    const now = new Date("2026-12-26T12:00:00Z");
    const h = signStripe(body, secret, now);
    expect(verifyStripeSignature(body, h, secret, now)).toBe(true);
    expect(verifyStripeSignature(body, `${h},v0=abc,secret=whsec_****`, secret, now)).toBe(true);
    expect(verifyStripeSignature(`${body} `, h, secret, now)).toBe(false);
    expect(verifyStripeSignature(body, h, "whsec_other", now)).toBe(false);
    expect(verifyStripeSignature(body, h, secret, new Date(now.getTime() + 6 * 60_000))).toBe(false);
  });

  it("opens a hosted page with our reference and turns payment_intent events into ours", async () => {
    const calls: { url: string; body: string }[] = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body ?? "") });
      if (url.includes("/checkout/sessions")) return new Response(JSON.stringify({ id: "cs_1", url: "https://checkout.stripe.test/cs_1" }));
      if (url.includes("/payment_methods/pm_9")) return new Response(JSON.stringify({ type: "card", card: { brand: "visa", last4: "4242" } }));
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;
    const s = stripeAdapter("sk_test_x", secret, fake);
    expect(s.testMode).toBe(true);
    const r = await s.checkout({ reference: "LP-ABC", title: "Follow-up", totalEur: 121.99, email: "a@b.test", locale: "fa", customerRef: null, saveForLater: true, successUrl: "https://x.test/ok", cancelUrl: "https://x.test/back" });
    expect(r).toEqual({ url: "https://checkout.stripe.test/cs_1", ref: "cs_1" });
    const sent = decodeURIComponent(calls[0].body);
    expect(sent).toContain("line_items[0][price_data][unit_amount]=12199");
    expect(sent).toContain("payment_intent_data[metadata][lp_reference]=LP-ABC");
    expect(sent).toContain("payment_intent_data[setup_future_usage]=off_session");
    expect(sent).toContain("customer_creation=always");
    expect(sent).toContain("locale=auto");

    const body = JSON.stringify({ id: "evt_9", type: "payment_intent.succeeded", data: { object: { id: "pi_9", amount_received: 12199, currency: "eur", metadata: { lp_reference: "LP-ABC", lp_via: "online" }, customer: "cus_9", payment_method: "pm_9", setup_future_usage: "off_session" } } });
    const evs = await s.parseWebhook(body, new Headers({ "stripe-signature": signStripe(body, secret) }));
    expect(evs).toEqual([expect.objectContaining({ kind: "paid", reference: "LP-ABC", amountEur: 121.99, via: "online", saved: { customerRef: "cus_9", methodRef: "pm_9", label: "Visa •••• 4242" } })]);
    expect(await s.parseWebhook(body, new Headers({ "stripe-signature": "t=1,v1=bad" }))).toBeNull();
    expect((await s.refund("pi_9", 10)).status).toBe("failed");
    expect(decodeURIComponent(calls.at(-1)!.body)).toBe("payment_intent=pi_9&amount=1000");
  });
});
