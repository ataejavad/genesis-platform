import type { Env } from "../registry";
import { chosen } from "../registry";
import { mockOnline } from "./mock-online";
import { stripeFromEnv } from "./stripe";

/*
 * How a customer pays, provider-agnostic (Javad 2026-12-26: small amounts online on the site, bank transfer with a
 * reference for large ones). PAYMENTS_PROVIDER = bank-transfer (IBAN + EPC QR code, Javad marks paid in Finance) or
 * an online company (stripe) that also offers a hosted payment page, saved cards for later charges and signed
 * webhooks. Finance logic (src/server/payments.ts) only sees this interface.
 */
export type PayInstructions = { provider: string; method: "bank_transfer" | "online"; qrPayload: string | null; payUrl: string | null };
export type Payee = { legalName: string | null; iban: string | null; bic: string | null };

/** What the hosted payment page needs. Amounts in euro; the adapter converts to its own unit. */
export type CheckoutInput = {
  reference: string;
  title: string;
  totalEur: number;
  email: string | null;
  locale: string;
  /** the payment company's customer id from an earlier payment, if any */
  customerRef: string | null;
  /** keep the card/account for the next milestones and monthly fees (the page says so) */
  saveForLater: boolean;
  successUrl: string;
  cancelUrl: string;
};

/** Charge a saved card/account without the customer present (monthly fee, next milestone). */
export type ChargeInput = { reference: string; title: string; totalEur: number; customerRef: string; methodRef: string };
export type ChargeResult = { ref: string | null; status: "succeeded" | "processing" | "failed"; reason: string | null };

/** A webhook message, translated into our words. */
export type PaymentEvent = {
  eventId: string;
  kind: "paid" | "failed" | "ignored";
  /** our invoice reference (LP-…) carried in the payment's metadata */
  reference: string | null;
  payRef: string | null;
  amountEur: number | null;
  currency: string | null;
  /** off-session charge of a saved method, or the customer on the payment page */
  via: "online" | "saved" | null;
  /** set when the payment saved the method for later */
  saved: { customerRef: string; methodRef: string; label: string | null } | null;
  reason: string | null;
};

export type OnlinePayments = {
  /** false for live keys until Javad switches live payments on; test keys always take no real money */
  testMode: boolean;
  checkout: (i: CheckoutInput) => Promise<{ url: string; ref: string }>;
  chargeSaved: (i: ChargeInput) => Promise<ChargeResult>;
  /** null = signature wrong (reject); [] = nothing for us */
  parseWebhook: (rawBody: string, headers: Headers, now?: Date) => Promise<PaymentEvent[] | null>;
  detach: (methodRef: string) => Promise<void>;
  /** money back for one payment (all of it when no amount is given); the order flow that uses it is not built yet */
  refund: (payRef: string, amountEur?: number) => Promise<{ ref: string | null; status: "succeeded" | "pending" | "failed"; reason: string | null }>;
};

export type Payments = {
  provider: string;
  howToPay: (payee: Payee, invoice: { totalEur: number; reference: string }) => Promise<PayInstructions>;
  online: OnlinePayments | null;
};

/** EPC QR payload (SEPA credit transfer, scanned by any EU banking app). */
export function epcPayload(co: Payee, i: { totalEur: number; reference: string }) {
  if (!co.iban || !co.legalName) return null;
  return ["BCD", "002", "1", "SCT", co.bic ?? "", co.legalName.slice(0, 70), co.iban, `EUR${i.totalEur.toFixed(2)}`, "", "", i.reference].join("\n");
}

const transfer = async (payee: Payee, invoice: { totalEur: number; reference: string }): Promise<PayInstructions> => ({ provider: "bank-transfer", method: "bank_transfer", qrPayload: epcPayload(payee, invoice), payUrl: null });

export const bankTransfer: Payments = { provider: "bank-transfer", howToPay: transfer, online: null };

/** An online company: bank details stay available next to it (large amounts, customers who prefer a transfer). */
export function withOnline(provider: string, online: OnlinePayments): Payments {
  return { provider, online, howToPay: async (payee, invoice) => ({ ...(await transfer(payee, invoice)), provider }) };
}

export function paymentsFromEnv(env: Env = process.env): Payments {
  switch (chosen("payments", env)) {
    case "stripe":
      return withOnline("stripe", stripeFromEnv(env));
    case "mock-online":
      return withOnline("mock-online", mockOnline);
    default:
      return bankTransfer;
  }
}
