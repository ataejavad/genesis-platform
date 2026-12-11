import { cookies } from "next/headers";
import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { joinNetwork } from "@/server/persona-network";
import { VID_COOKIE } from "@/server/visitor";

// Public: Persona Marketplace waiting list (Persona page). Consent is required; spam is held back by a honeypot.
export async function POST(req: Request) {
  try {
    const res = await joinNetwork(getDb(), await req.json(), { vid: (await cookies()).get(VID_COOKIE)?.value });
    return Response.json({ ok: true, repeat: res.repeat }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
