import { getDb } from "@/db";
import { authenticateAgent } from "@/server/api-keys";
import { errorResponse } from "@/server/http";
import { agentPosted } from "@/server/media";

/** The posting agent (scope media:post) reports a piece as live with its LinkedIn post links: { pageUrl, profileUrl? }. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "media:post");
    const { id } = await ctx.params;
    const p = await agentPosted(db, auth.actor, id, await req.json());
    return Response.json({ id: p.id, status: p.status });
  } catch (err) {
    return errorResponse(err);
  }
}
