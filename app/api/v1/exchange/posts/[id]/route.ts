import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { closePost, renewPost, setListed } from "@/server/exchange";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";

// The company keeps a post open ("still needed"), closes it, or shows it in / takes it out of the public marketplace.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await req.json()) as { action?: string; side?: string };
    const me = await exchangeViewer(body.side);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    if (body.action === "renew") return Response.json(await renewPost(getDb(), me.actor, me.viewer, id));
    if (body.action === "close") return Response.json(await closePost(getDb(), me.actor, me.viewer, id));
    if (body.action === "list" || body.action === "unlist") return Response.json(await setListed(getDb(), me.actor, me.viewer, id, body.action === "list"));
    throw new AppError(400, "invalid", "action must be renew, close, list or unlist");
  } catch (err) {
    return errorResponse(err);
  }
}
