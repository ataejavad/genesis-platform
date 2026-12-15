import { getDb } from "@/db";
import { authenticateAgent } from "@/server/api-keys";
import { brainForApi, brainFromApi } from "@/server/brain";
import { forbidden } from "@/server/errors";
import { errorResponse } from "@/server/http";

/**
 * The Persona API (2026-12-15): a company's own key (Persona › Operations › Connected apps) reads its Persona
 * (persona:read) and adds facts and records to it (persona:write). Facts arrive as suggestions the company keeps;
 * records become linked items. Zapier, Make and n8n connect other apps through this.
 */
export async function GET(req: Request) {
  try {
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "persona:read");
    if (!auth.orgId) throw forbidden("this key belongs to no company");
    return Response.json(await brainForApi(db, auth.orgId));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "persona:write");
    if (!auth.orgId) throw forbidden("this key belongs to no company");
    return Response.json(await brainFromApi(db, auth.actor, auth.orgId, await req.json()), { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
