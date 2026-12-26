import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { createAgentKey } from "@/server/market";

// The company connects its own outside AI agent: a key that acts only for this company (returned once).
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const me = await exchangeViewer(typeof body.side === "string" ? body.side : null);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    return Response.json(await createAgentKey(getDb(), me.actor, me.viewer, body));
  } catch (err) {
    return errorResponse(err);
  }
}
