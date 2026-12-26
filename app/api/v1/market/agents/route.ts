import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { saveAgent } from "@/server/market";

// The signed-in company switches on (or changes) its marketplace agent.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const me = await exchangeViewer(typeof body.side === "string" ? body.side : null);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    const row = await saveAgent(getDb(), me.actor, me.viewer, body, typeof body.id === "string" ? body.id : undefined);
    return Response.json({ id: row.id, status: row.status });
  } catch (err) {
    return errorResponse(err);
  }
}
