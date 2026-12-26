import { createHmac, timingSafeEqual } from "node:crypto";
import type { OnlinePayments, PaymentEvent } from "./index";

/*
 * Mock online payment (tests, local demo): the "payment page" is our own success URL, webhooks are JSON signed with
 * MOCK_PAY_SECRET. Saved charges succeed unless the amount ends in .13 (a declined card).
 */
export const MOCK_PAY_SECRET = "mock-pay-secret";

export const signMock = (body: string) => createHmac("sha256", MOCK_PAY_SECRET).update(body).digest("hex");

export const mockOnline: OnlinePayments = {
  testMode: true,
  async checkout(i) {
    return { url: `${i.successUrl}${i.successUrl.includes("?") ? "&" : "?"}mock=${encodeURIComponent(i.reference)}${i.saveForLater ? "&save=1" : ""}`, ref: `mock_cs_${i.reference}` };
  },
  async chargeSaved(i) {
    if (Math.round(i.totalEur * 100) % 100 === 13) return { ref: `mock_pi_${i.reference}`, status: "failed", reason: "card_declined" };
    return { ref: `mock_pi_${i.reference}`, status: "succeeded", reason: null };
  },
  async parseWebhook(rawBody, headers) {
    const sig = headers.get("x-mock-signature") ?? "";
    const want = signMock(rawBody);
    if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
    return (JSON.parse(rawBody) as { events: PaymentEvent[] }).events;
  },
  async detach() {},
  async refund(payRef) {
    return { ref: `mock_re_${payRef}`, status: "succeeded", reason: null };
  },
};
