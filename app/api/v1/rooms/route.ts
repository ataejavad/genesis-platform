import { getDb } from "@/db";
import { authenticateAgent } from "@/server/api-keys";
import { errorResponse } from "@/server/http";
import { partnerForKey } from "@/server/partners";
import { roomsFor } from "@/server/rooms";

/** A supplier's agent lists its rooms (requests and projects), named as the supplier sees them. Scope partner:work. */
export async function GET(req: Request) {
  try {
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "partner:work");
    const p = await partnerForKey(db, auth.actor.apiKeyId);
    return Response.json({ rooms: await roomsFor(db, { side: "partner", partnerId: p.id, name: p.name }) });
  } catch (err) {
    return errorResponse(err);
  }
}
