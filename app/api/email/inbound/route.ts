import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { inboundFromEnv } from "@/providers/inbound-email";
import { receiveInbound } from "@/server/inbound-email";

/*
 * Replies by email: the inbound provider posts each received mail here (?key=INBOUND_EMAIL_SECRET). Always answers
 * 200 once the key is right, so the provider does not resend a batch because one mail was dropped.
 */
export async function POST(req: Request) {
  const inbound = inboundFromEnv();
  if (!inbound) return new Response("Not found", { status: 404 });
  const key = Buffer.from(new URL(req.url).searchParams.get("key") ?? "");
  const want = Buffer.from(inbound.secret);
  if (key.length !== want.length || !timingSafeEqual(key, want)) return new Response("Forbidden", { status: 403 });
  const payload = await req.json().catch(() => null);
  const r = await receiveInbound(getDb(), payload, inbound);
  return Response.json(r);
}
