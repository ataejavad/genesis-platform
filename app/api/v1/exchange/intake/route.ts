import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { intakeTurn, profileFor } from "@/server/exchange";
import { errorResponse } from "@/server/http";

// One step of the two-door chat (area, next question or the card). Stores nothing. A signed-in company's Persona answers
// what it already knows, so the company is not asked again.
export async function POST(req: Request) {
  try {
    const db = getDb();
    const body = (await req.json()) as Record<string, unknown>;
    const me = typeof body.side === "string" ? await exchangeViewer(body.side) : null;
    const profile = me ? await profileFor(db, me.viewer, String(body.lang ?? "en")) : null;
    return Response.json(await intakeTurn(db, body, profile));
  } catch (err) {
    return errorResponse(err);
  }
}
