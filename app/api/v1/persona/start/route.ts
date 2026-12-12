import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { startFreePersona } from "@/server/persona-start";

// Public: "Start your Persona, free" → free account + invite email + the website read (capped per caller per hour).
export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
    const r = await startFreePersona(getDb(), await req.json(), { ip });
    return Response.json({ ok: true, status: r.status }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
