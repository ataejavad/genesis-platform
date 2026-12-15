import { getDb } from "@/db";
import { authenticateAgent } from "@/server/api-keys";
import { errorResponse } from "@/server/http";
import { agentQueue } from "@/server/media";

export const dynamic = "force-dynamic";

/**
 * Our LinkedIn posting agent (scope media:post) asks what to post now: handed LinkedIn pieces with the company-page
 * text, the profile text, the image and the two composer links. Empty while Javad's LinkedIn switch is off.
 */
export async function GET(req: Request) {
  try {
    const db = getDb();
    await authenticateAgent(db, req.headers.get("authorization"), "media:post");
    return Response.json(await agentQueue(db));
  } catch (err) {
    return errorResponse(err);
  }
}
