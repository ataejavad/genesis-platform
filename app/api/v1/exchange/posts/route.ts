import { headers } from "next/headers";
import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { postFromPartner, postFromPortal, postFromSite } from "@/server/exchange";
import { errorResponse } from "@/server/http";

// Two-door chat: a signed-in company posts from its dashboard; a visitor posts with company + email (free account).
export async function POST(req: Request) {
  try {
    const db = getDb();
    const body = (await req.json()) as Record<string, unknown>;
    const me = await exchangeViewer(typeof body.side === "string" ? body.side : null);
    if (me && body.side) {
      if (me.as === "portal" && me.viewer.orgId) return Response.json({ status: "posted", ...(await postFromPortal(db, me.actor, me.viewer.orgId, me.email, body)) });
      if (me.viewer.partnerId) return Response.json({ status: "posted", ...(await postFromPartner(db, me.actor, me.viewer.partnerId, body)) });
    }
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    return Response.json(await postFromSite(db, body, { ip }));
  } catch (err) {
    return errorResponse(err);
  }
}
