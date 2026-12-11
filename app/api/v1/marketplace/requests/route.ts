import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { sendRequest } from "@/server/marketplace";

// Public: a request to a listed company (passed on by our team; nothing is agreed here). Capped per caller per hour.
export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
    const r = await sendRequest(getDb(), await req.json(), { via: "site", ip });
    return Response.json({ ok: true, id: r.id }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
