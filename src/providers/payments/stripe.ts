import { createHmac, timingSafeEqual } from "node:crypto";
import type { Env } from "../registry";
import type { ChargeResult, OnlinePayments, PaymentEvent } from "./index";

/*
 * Stripe adapter, plain REST (no SDK). Docs checked 2026-12-26:
 *   hosted page  POST /v1/checkout/sessions  mode=payment, payment_intent_data[setup_future_usage]=off_session to keep the card
 *   later charge POST /v1/payment_intents    customer + payment_method + off_session=true + confirm=true
 *   refund       POST /v1/refunds          payment_intent (+ amount for part of it)
 *   webhooks     Stripe-Signature "t=…,v1=…": HMAC-SHA256 of `${t}.${rawBody}` with the whsec_ secret, 5 min tolerance
 * Both the page and the later charges put our reference in the PaymentIntent metadata, so one event type
 * (payment_intent.succeeded / payment_intent.payment_failed) covers every payment.
 */

const API = "https://api.stripe.com/v1";
const TOLERANCE_S = 300;
// Checkout page languages Stripe offers among ours; others get "auto" (the browser's language)
const LOCALES = new Set(["it", "de", "en", "fr", "es"]);

type Fetch = typeof fetch;

/** Stripe's form encoding: nested keys as a[b][c]=v. */
export function form(params: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(params).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) return [];
    if (typeof v === "object") return form(v as Record<string, unknown>, key);
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`];
  });
}

export const cents = (eur: number) => Math.round(eur * 100);

/** Checks the Stripe-Signature header against the raw body (any matching v1 signature, timestamp within 5 minutes). */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, now = new Date()) {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!t || !sigs.length) return false;
  if (Math.abs(now.getTime() / 1000 - Number(t)) > TOLERANCE_S) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));
  return sigs.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), expected));
}

/** For tests and the local check: a header Stripe would send. */
export function signStripe(rawBody: string, secret: string, now = new Date()) {
  const t = Math.floor(now.getTime() / 1000);
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex")}`;
}

type PI = { id: string; amount?: number; amount_received?: number; currency?: string; metadata?: Record<string, string>; customer?: string | null; payment_method?: string | null; setup_future_usage?: string | null; last_payment_error?: { message?: string; code?: string } | null };

export function stripeAdapter(secretKey: string, webhookSecret: string, fetchImpl: Fetch = fetch): OnlinePayments {
  async function call<T>(path: string, params: Record<string, unknown> | null, method = "POST"): Promise<{ ok: boolean; status: number; body: T & { error?: { message?: string; code?: string; payment_intent?: PI } } }> {
    const res = await fetchImpl(`${API}${path}`, {
      method,
      headers: { authorization: `Bearer ${secretKey}`, ...(params ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
      body: params ? form(params).join("&") : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    return { ok: res.ok, status: res.status, body: (await res.json().catch(() => ({}))) as never };
  }

  async function label(methodRef: string): Promise<string | null> {
    const r = await call<{ type?: string; card?: { brand?: string; last4?: string }; sepa_debit?: { last4?: string } }>(`/payment_methods/${encodeURIComponent(methodRef)}`, null, "GET").catch(() => null);
    if (!r?.ok) return null;
    const b = r.body;
    if (b.card?.last4) return `${(b.card.brand ?? "card").replace(/^\w/, (c) => c.toUpperCase())} •••• ${b.card.last4}`;
    if (b.sepa_debit?.last4) return `SEPA •••• ${b.sepa_debit.last4}`;
    return b.type ?? null;
  }

  return {
    testMode: secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_"),

    async checkout(i) {
      const lang = i.locale.slice(0, 2);
      const r = await call<{ id: string; url: string }>("/checkout/sessions", {
        mode: "payment",
        line_items: { 0: { quantity: 1, price_data: { currency: "eur", unit_amount: cents(i.totalEur), product_data: { name: i.title.slice(0, 250) } } } },
        success_url: i.successUrl,
        cancel_url: i.cancelUrl,
        client_reference_id: i.reference,
        locale: LOCALES.has(lang) ? lang : "auto",
        ...(i.customerRef ? { customer: i.customerRef } : { customer_creation: "always", ...(i.email ? { customer_email: i.email } : {}) }),
        metadata: { lp_reference: i.reference },
        payment_intent_data: { description: `${i.reference} · ${i.title}`.slice(0, 500), metadata: { lp_reference: i.reference, lp_via: "online" }, ...(i.saveForLater ? { setup_future_usage: "off_session" } : {}) },
      });
      if (!r.ok || !r.body.url) throw new Error(`stripe checkout ${r.status}: ${r.body.error?.message ?? "no url"}`);
      return { url: r.body.url, ref: r.body.id };
    },

    async chargeSaved(i): Promise<ChargeResult> {
      const r = await call<PI & { status?: string }>("/payment_intents", {
        amount: cents(i.totalEur),
        currency: "eur",
        customer: i.customerRef,
        payment_method: i.methodRef,
        off_session: "true",
        confirm: "true",
        description: `${i.reference} · ${i.title}`.slice(0, 500),
        metadata: { lp_reference: i.reference, lp_via: "saved" },
      });
      if (r.ok) return { ref: r.body.id, status: r.body.status === "succeeded" ? "succeeded" : r.body.status === "processing" ? "processing" : "failed", reason: r.body.status === "succeeded" || r.body.status === "processing" ? null : (r.body.status ?? "unknown") };
      // a declined card or one that needs the customer (3-D Secure) comes back as an error with the PaymentIntent inside
      return { ref: r.body.error?.payment_intent?.id ?? null, status: "failed", reason: r.body.error?.code ?? r.body.error?.message ?? `http ${r.status}` };
    },

    async parseWebhook(rawBody, headers, now = new Date()) {
      if (!verifyStripeSignature(rawBody, headers.get("stripe-signature"), webhookSecret, now)) return null;
      const ev = JSON.parse(rawBody) as { id: string; type: string; data?: { object?: PI } };
      const pi = ev.data?.object;
      const base: PaymentEvent = { eventId: ev.id, kind: "ignored", reference: pi?.metadata?.lp_reference ?? null, payRef: pi?.id ?? null, amountEur: null, currency: pi?.currency ?? null, via: pi?.metadata?.lp_via === "saved" ? "saved" : pi?.metadata?.lp_via === "online" ? "online" : null, saved: null, reason: null };
      if (!pi || !base.reference) return [{ ...base, kind: "ignored", reason: ev.type }];
      if (ev.type === "payment_intent.succeeded") {
        const saved = pi.setup_future_usage === "off_session" && pi.customer && pi.payment_method ? { customerRef: String(pi.customer), methodRef: String(pi.payment_method), label: await label(String(pi.payment_method)) } : null;
        return [{ ...base, kind: "paid", amountEur: (pi.amount_received ?? pi.amount ?? 0) / 100, saved }];
      }
      if (ev.type === "payment_intent.payment_failed") return [{ ...base, kind: "failed", reason: pi.last_payment_error?.code ?? pi.last_payment_error?.message ?? "failed" }];
      return [{ ...base, kind: "ignored", reason: ev.type }];
    },

    async detach(methodRef) {
      await call(`/payment_methods/${encodeURIComponent(methodRef)}/detach`, {});
    },

    async refund(payRef, amountEur) {
      const r = await call<{ id?: string; status?: string }>("/refunds", { payment_intent: payRef, ...(amountEur != null ? { amount: cents(amountEur) } : {}) });
      if (!r.ok) return { ref: null, status: "failed", reason: r.body.error?.code ?? r.body.error?.message ?? `http ${r.status}` };
      return { ref: r.body.id ?? null, status: r.body.status === "succeeded" ? "succeeded" : r.body.status === "failed" || r.body.status === "canceled" ? "failed" : "pending", reason: null };
    },
  };
}

export function stripeFromEnv(env: Env = process.env, fetchImpl: Fetch = fetch) {
  return stripeAdapter(env.STRIPE_SECRET_KEY ?? "", env.STRIPE_WEBHOOK_SECRET ?? "", fetchImpl);
}
