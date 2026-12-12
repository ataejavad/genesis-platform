import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { askPersona } from "@/server/persona-public";

// Public: ask a listed company's Persona (answers only from what the company made public; capped per caller).
export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
    const r = await askPersona(getDb(), await req.json(), { via: "site", ip });
    return Response.json({ ok: true, ...r });
  } catch (err) {
    return errorResponse(err);
  }
}
