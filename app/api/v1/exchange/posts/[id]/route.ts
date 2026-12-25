import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { closePost, renewPost } from "@/server/exchange";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";

// The company keeps a post open ("still needed") or closes it.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await req.json()) as { action?: string; side?: string };
    const me = await exchangeViewer(body.side);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    if (body.action === "renew") return Response.json(await renewPost(getDb(), me.actor, me.viewer, id));
    if (body.action === "close") return Response.json(await closePost(getDb(), me.actor, me.viewer, id));
    throw new AppError(400, "invalid", "action must be renew or close");
  } catch (err) {
    return errorResponse(err);
  }
}
