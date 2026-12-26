import { getDb } from "@/db";
import { paymentsFromEnv } from "@/providers/payments";
import { handlePaymentEvents } from "@/server/payments";

// The payment provider tells us a payment succeeded or failed (signed; set this URL in its dashboard with the events
// payment_intent.succeeded and payment_intent.payment_failed). Paid → request marked paid → project starts.
export async function POST(req: Request) {
  const pay = paymentsFromEnv();
  if (!pay.online) return new Response("online payments off", { status: 404 });
  const raw = await req.text();
  const evs = await pay.online.parseWebhook(raw, req.headers).catch(() => null);
  if (!evs) return new Response("bad signature", { status: 400 });
  try {
    const out = await handlePaymentEvents(getDb(), pay.provider, evs);
    return Response.json({ ok: true, out });
  } catch (err) {
    console.error("payment webhook", err);
    // 500 → the provider retries later; each event is handled once (payment_events)
    return new Response("retry", { status: 500 });
  }
}
