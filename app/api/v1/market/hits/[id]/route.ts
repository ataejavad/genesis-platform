import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { decideHit } from "@/server/market";

// The company acts on what its agent found: "interested" (opens the match) or "not for us".
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await req.json()) as { action?: string; side?: string; lang?: string };
    const me = await exchangeViewer(body.side);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    if (body.action !== "interest" && body.action !== "drop") throw new AppError(400, "invalid", "action must be interest or drop");
    return Response.json(await decideHit(getDb(), { viewer: me.viewer, email: me.email, actor: me.actor }, id, body.action, body.lang ?? "en"));
  } catch (err) {
    return errorResponse(err);
  }
}
