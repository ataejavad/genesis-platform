import { createHmac, timingSafeEqual } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db";
import { companyProfile, invoices, orders, organizations, paymentEvents, paymentMethods, servicePackages } from "@/db/schema";
import { type Payments, type PaymentEvent, paymentsFromEnv } from "@/providers/payments";
import { saveConsentText } from "@/config/pay-copy";
import type { Actor } from "./actor";
import { autoContract } from "./contracts";
import { AppError, notFound } from "./errors";
import { audit, emit } from "./events";
import { markInvoicePaid } from "./finance";
import { customerPeople } from "./notify";
import { getSwitch, setSwitch } from "./switches";

/*
 * Online payment (Javad 2026-12-26): small amounts are paid on the site (card, Apple/Google Pay) instead of a bank
 * transfer; large ones keep the bank transfer with its reference. Everything here talks to the payments adapter only.
 *
 *   payment request ─▶ pay link (/pay/<id>, signed) ─▶ our pay page (amount, optional "save card" box) ─▶ provider page
 *   provider webhook ─▶ handlePaymentEvents ─▶ markInvoicePaid (deposit starts the project, as before)
 *   next milestone / monthly fee ─▶ autoCharge on the saved card ─▶ paid, or the customer gets a pay link
 *
 * Test keys take no real money; a live key is refused until Javad turns on "payments:live" in Cockpit › Finance.
 */

export const LIVE_SWITCH = "payments:live";
const SYSTEM: Actor = { type: "system", id: "payments" };
const appUrl = () => (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
const secret = () => process.env.BETTER_AUTH_SECRET ?? "dev-secret";

/* ───────────── Signed pay links (emails, chat cards, the order screen) ───────────── */

const sign = (kind: "i" | "o", id: string) => createHmac("sha256", secret()).update(`pay:${kind}:${id}`).digest("base64url").slice(0, 32);

export function checkPayToken(kind: "i" | "o", id: string, token: string | null | undefined) {
  const want = sign(kind, id);
  return !!token && token.length === want.length && timingSafeEqual(Buffer.from(token), Buffer.from(want));
}

export const payLink = (invoiceId: string) => `${appUrl()}/pay/${invoiceId}?s=${sign("i", invoiceId)}`;
export const orderPayLink = (orderId: string) => `${appUrl()}/pay/order/${orderId}?s=${sign("o", orderId)}`;

/* ───────────── Is online payment on, and for which request ───────────── */

export async function onlineState(db: DbOrTx, pay: Payments = paymentsFromEnv()) {
  const [co] = await db.select({ max: companyProfile.onlinePayMaxEur }).from(companyProfile).where(eq(companyProfile.id, "main"));
  const live = (await getSwitch(db, LIVE_SWITCH))?.enabled === true;
  const maxEur = co?.max ?? 1000;
  if (!pay.online) return { on: false as const, provider: pay.provider, testMode: false, live, maxEur, why: "no online payment company connected (PAYMENTS_PROVIDER)" };
  if (!pay.online.testMode && !live) return { on: false as const, provider: pay.provider, testMode: false, live, maxEur, why: "live key set but live online payments are switched off" };
  return { on: true as const, provider: pay.provider, testMode: pay.online.testMode, live, maxEur, why: null };
}

export type OnlineOffer = { canPay: boolean; link: string | null; testMode: boolean; overLimit: boolean };

/** What the customer sees next to an open request: a pay-online button, or bank transfer only (off, or above the limit). */
export function offerFor(state: Awaited<ReturnType<typeof onlineState>>, i: { id: string; status: string; totalEur: number }): OnlineOffer {
  const overLimit = state.on && i.totalEur > state.maxEur;
  const canPay = state.on && i.status === "requested" && !overLimit;
  return { canPay, link: canPay ? payLink(i.id) : null, testMode: state.testMode, overLimit };
}

/* ───────────── Customer pays on the provider's page ───────────── */

async function savedMethod(db: DbOrTx, orgId: string, provider: string) {
  const [m] = await db.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, orgId), eq(paymentMethods.provider, provider), eq(paymentMethods.status, "active"))).orderBy(desc(paymentMethods.createdAt)).limit(1);
  return m ?? null;
}

/** The pay page's button: checks the request again and returns the provider page to send the customer to. */
export async function startCheckout(db: Db, invoiceId: string, opts: { save: boolean; ip?: string | null }, pay: Payments = paymentsFromEnv()) {
  const [i] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!i) throw notFound("invoice");
  const state = await onlineState(db, pay);
  const offer = offerFor(state, i);
  if (i.status !== "requested") throw new AppError(409, "not_open", "this payment request is already paid or cancelled");
  if (!offer.canPay || !pay.online) throw new AppError(409, "online_off", offer.overLimit ? "above the online limit: please pay by bank transfer" : "online payment is not available");
  const people = await customerPeople(db, i.orgId);
  const lang = people[0]?.locale ?? "en";
  const prior = await savedMethod(db, i.orgId, pay.provider);
  // only monthly services and later milestones are charged again, so the box only makes sense when one is coming
  const save = opts.save;
  const back = `${appUrl()}/pay/${i.id}?s=${sign("i", i.id)}`;
  const r = await pay.online.checkout({ reference: i.reference, title: i.title, totalEur: i.totalEur, email: people[0]?.email ?? null, locale: lang, customerRef: prior?.customerRef ?? null, saveForLater: save, successUrl: `${back}&done=1`, cancelUrl: back });
  await db.transaction(async (tx) => {
    await audit(tx, SYSTEM, "payment.checkout_started", { type: "invoice", id: i.id }, null, { provider: pay.provider, ref: r.ref, testMode: state.testMode, save, consent: save ? { text: saveConsentText(lang), ip: opts.ip ?? null, at: new Date().toISOString() } : null });
  });
  return r.url;
}

/**
 * The order screen's "Pay now": a direct-purchase order gets its payment request at once (the worker does the same a
 * moment later; whoever is first wins). Returns the request to pay, or why there is none yet.
 */
export async function invoiceForOrder(db: Db, orderId: string) {
  const [o] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId));
  if (!o) throw notFound("order");
  if (o.status === "new") await autoContract(db, orderId).catch(() => null);
  const [i] = await db.select({ id: invoices.id, status: invoices.status }).from(invoices).where(and(eq(invoices.orderId, orderId), eq(invoices.kind, "deposit"))).orderBy(desc(invoices.createdAt)).limit(1);
  const [after] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId));
  return { invoiceId: i?.id ?? null, invoiceStatus: i?.status ?? null, orderStatus: after?.status ?? o.status };
}

/* ───────────── Webhooks: the provider says money arrived (or did not) ───────────── */

const sameAmount = (a: number | null, b: number) => a != null && Math.abs(a - b) < 0.005;

export async function handlePaymentEvents(db: Db, provider: string, evs: PaymentEvent[], now = new Date()) {
  const out: string[] = [];
  for (const ev of evs) {
    // each provider event once (they retry and may send twice)
    const [first] = await db.insert(paymentEvents).values({ provider, eventId: ev.eventId, kind: ev.kind, outcome: "received", detail: { reference: ev.reference, payRef: ev.payRef, amountEur: ev.amountEur, via: ev.via, reason: ev.reason } }).onConflictDoNothing().returning({ id: paymentEvents.id });
    if (!first) { out.push("duplicate"); continue; }
    // a crash leaves no trace, so the provider's retry is handled again
    const outcome = await handleOne(db, provider, ev, now).catch(async (err) => {
      await db.delete(paymentEvents).where(eq(paymentEvents.id, first.id));
      throw err;
    });
    const [i] = ev.reference ? await db.select({ id: invoices.id }).from(invoices).where(eq(invoices.reference, ev.reference)) : [];
    await db.update(paymentEvents).set({ outcome, invoiceId: i?.id ?? null }).where(eq(paymentEvents.id, first.id));
    out.push(outcome);
  }
  return out;
}

async function handleOne(db: Db, provider: string, ev: PaymentEvent, now: Date): Promise<string> {
  if (ev.kind === "ignored" || !ev.reference) return "ignored";
  const [i] = await db.select().from(invoices).where(eq(invoices.reference, ev.reference));
  const flag = (why: string) =>
    db.transaction(async (tx) => {
      await emit(tx, SYSTEM, "payment.unmatched", { type: "invoice", id: i?.id ?? ev.reference! }, { provider, why, reference: ev.reference, amountEur: ev.amountEur, payRef: ev.payRef, totalEur: i?.totalEur ?? null, title: i?.title ?? null });
      await audit(tx, SYSTEM, "payment.unmatched", { type: "invoice", id: i?.id ?? ev.reference! }, null, { provider, why, payRef: ev.payRef, amountEur: ev.amountEur });
    });
  if (!i) return (await flag("no payment request with this reference"), "unmatched");

  if (ev.kind === "failed") {
    // the customer on the payment page sees the error there; only an automatic charge needs a follow-up
    if (ev.via !== "saved" || i.status !== "requested") return "ignored";
    await chargeFailed(db, i, ev.reason ?? "failed", now);
    return "charge_failed";
  }

  if (ev.currency && ev.currency.toLowerCase() !== "eur") return (await flag(`paid in ${ev.currency}`), "amount_mismatch");
  if (!sameAmount(ev.amountEur, i.totalEur)) return (await flag(`paid ${ev.amountEur} instead of ${i.totalEur}`), "amount_mismatch");
  if (ev.saved && ev.via !== "saved") await saveMethod(db, i.orgId, provider, ev.saved, now);
  if (i.status === "requested") {
    await markInvoicePaid(db, SYSTEM, i.id, now, { paidVia: ev.via === "saved" ? "saved" : "online", payProvider: provider, payRef: ev.payRef });
    return "paid";
  }
  // already paid by the same payment (we marked it from the charge answer): nothing to do
  if (i.payRef && i.payRef === ev.payRef) return "already_paid";
  // paid twice (bank transfer and card, or two cards): Javad refunds one
  return (await flag(i.status === "cancelled" ? "paid a cancelled request" : `paid twice (already ${i.paidVia ?? "marked paid"})`), "double_payment");
}

async function saveMethod(db: Db, orgId: string, provider: string, m: NonNullable<PaymentEvent["saved"]>, now: Date) {
  const [people] = await customerPeople(db, orgId);
  const lang = people?.locale ?? "en";
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(paymentMethods)
      .values({ orgId, provider, customerRef: m.customerRef, methodRef: m.methodRef, label: m.label, consent: { text: saveConsentText(lang), at: now.toISOString() } })
      .onConflictDoUpdate({ target: [paymentMethods.provider, paymentMethods.methodRef], set: { status: "active", removedAt: null, label: m.label } })
      .returning({ id: paymentMethods.id });
    await audit(tx, SYSTEM, "payment_method.saved", { type: "payment_method", id: row.id }, null, { orgId, provider, label: m.label });
  });
}

async function chargeFailed(db: Db, i: typeof invoices.$inferSelect, reason: string, now: Date) {
  await db.transaction(async (tx) => {
    const [row] = await tx.update(invoices).set({ chargeFailedAt: now }).where(and(eq(invoices.id, i.id), eq(invoices.status, "requested"))).returning({ id: invoices.id });
    if (!row) return;
    await emit(tx, SYSTEM, "invoice.charge_failed", { type: "invoice", id: i.id }, { orgId: i.orgId, kind: i.kind, totalEur: i.totalEur, title: i.title, reason });
    await audit(tx, SYSTEM, "invoice.charge_failed", { type: "invoice", id: i.id }, null, { reason });
  });
}

/* ───────────── Saved card: next milestone and monthly fee charged by themselves ───────────── */

/** Worker, on invoice.requested: a customer with a saved card pays milestones and monthly fees without doing anything. */
export async function autoCharge(db: Db, invoiceId: string, pay: Payments = paymentsFromEnv(), now = new Date()) {
  const [i] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!i || i.status !== "requested" || i.chargeFailedAt) return { skipped: "not open" };
  if (i.kind !== "subscription" && i.kind !== "milestone") return { skipped: "first payment: the customer pays on the page" };
  const state = await onlineState(db, pay);
  if (!state.on || !pay.online) return { skipped: "online payment off" };
  if (i.totalEur > state.maxEur) return { skipped: "above the online limit: bank transfer" };
  const m = await savedMethod(db, i.orgId, pay.provider);
  if (!m) return { skipped: "no saved card" };
  const r = await pay.online.chargeSaved({ reference: i.reference, title: i.title, totalEur: i.totalEur, customerRef: m.customerRef, methodRef: m.methodRef });
  if (r.status === "succeeded") {
    await markInvoicePaid(db, SYSTEM, i.id, now, { paidVia: "saved", payProvider: pay.provider, payRef: r.ref });
    return { paid: true };
  }
  if (r.status === "processing") return { processing: true };
  await chargeFailed(db, i, r.reason ?? "failed", now);
  return { failed: r.reason };
}

/* ───────────── Customer and cockpit settings ───────────── */

export const hasSavedCard = async (db: DbOrTx, orgId: string) => (await db.select({ id: paymentMethods.id }).from(paymentMethods).where(and(eq(paymentMethods.orgId, orgId), eq(paymentMethods.status, "active"))).limit(1)).length > 0;

export async function methodsFor(db: DbOrTx, orgId: string) {
  return db.select({ id: paymentMethods.id, label: paymentMethods.label, provider: paymentMethods.provider, createdAt: paymentMethods.createdAt }).from(paymentMethods).where(and(eq(paymentMethods.orgId, orgId), eq(paymentMethods.status, "active"))).orderBy(desc(paymentMethods.createdAt));
}

/** The customer removes a saved card in Billing: no more automatic charges (requests then come with a pay link). */
export async function removeMethod(db: Db, actor: Actor, orgId: string, methodId: string, pay: Payments = paymentsFromEnv()) {
  const m = await db.transaction(async (tx) => {
    const [row] = await tx.update(paymentMethods).set({ status: "removed", removedAt: new Date() }).where(and(eq(paymentMethods.id, methodId), eq(paymentMethods.orgId, orgId), eq(paymentMethods.status, "active"))).returning();
    if (!row) throw notFound("payment method");
    await audit(tx, actor, "payment_method.removed", { type: "payment_method", id: row.id }, { status: "active" }, { status: "removed" });
    return row;
  });
  if (pay.provider === m.provider && pay.online) await pay.online.detach(m.methodRef).catch((err) => console.error("detach", err));
}

export async function setOnlineLimit(db: Db, actor: Actor, maxEur: number) {
  if (!Number.isFinite(maxEur) || maxEur < 0 || maxEur > 100_000) throw new AppError(400, "bad_limit", "limit between €0 and €100,000");
  await db.transaction(async (tx) => {
    const [before] = await tx.select({ max: companyProfile.onlinePayMaxEur }).from(companyProfile).where(eq(companyProfile.id, "main"));
    await tx.insert(companyProfile).values({ id: "main", onlinePayMaxEur: Math.round(maxEur) }).onConflictDoUpdate({ target: companyProfile.id, set: { onlinePayMaxEur: Math.round(maxEur) } });
    await audit(tx, actor, "payments.limit_changed", { type: "company", id: "main" }, before ? { maxEur: before.max } : null, { maxEur: Math.round(maxEur) });
  });
}

export async function setLivePayments(db: Db, actor: Actor, on: boolean) {
  await setSwitch(db, actor, LIVE_SWITCH, on, on ? "live online payments: real money" : "online payments only with test keys");
}

/** Cockpit › Finance: state, last provider messages that need a look. */
export async function paymentBoard(db: Db) {
  const state = await onlineState(db);
  const problems = await db.select().from(paymentEvents).where(and(eq(paymentEvents.provider, state.provider))).orderBy(desc(paymentEvents.createdAt)).limit(50);
  const saved = await db.select({ n: paymentMethods.id }).from(paymentMethods).where(eq(paymentMethods.status, "active"));
  return { state, saved: saved.length, problems: problems.filter((p) => ["unmatched", "amount_mismatch", "double_payment", "charge_failed"].includes(p.outcome)).slice(0, 10) };
}

/* ───────────── Pages ───────────── */

/** Everything the pay page shows: the request, the customer's language, our bank details, the online offer. */
export async function payPage(db: Db, invoiceId: string) {
  const [i] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!i) return null;
  const [org] = await db.select({ locale: organizations.locale }).from(organizations).where(eq(organizations.id, i.orgId));
  const [co] = await db.select().from(companyProfile).where(eq(companyProfile.id, "main"));
  const state = await onlineState(db);
  return { invoice: i, lang: (org?.locale ?? "en").slice(0, 2), company: co ?? null, state, offer: offerFor(state, i) };
}

/** The order screen offers "Pay now" when the package is bought directly (no contract) and online payment is on. */
export async function orderPayUrl(db: Db, orderId: string) {
  const [o] = await db.select({ terms: orders.terms, mode: servicePackages.contractMode, partnerId: orders.partnerId }).from(orders).leftJoin(servicePackages, eq(servicePackages.slug, orders.packageSlug)).where(eq(orders.id, orderId));
  if (!o || o.mode !== "direct" || !o.terms || o.partnerId) return null;
  return (await onlineState(db)).on ? orderPayLink(orderId) : null;
}
