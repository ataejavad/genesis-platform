import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { setAgentStatus } from "@/server/market";

// Pause, switch on or delete an agent (deleting a connected agent switches its key off).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await req.json()) as { status?: string; side?: string };
    const me = await exchangeViewer(body.side);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    if (body.status !== "active" && body.status !== "paused" && body.status !== "ended") throw new AppError(400, "invalid", "status must be active, paused or ended");
    return Response.json(await setAgentStatus(getDb(), me.actor, me.viewer, id, body.status));
  } catch (err) {
    return errorResponse(err);
  }
}
