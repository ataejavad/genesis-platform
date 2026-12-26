import { getDb } from "@/db";
import { getAgentOrder } from "@/server/agent-buy";
import { authenticateAgent } from "@/server/api-keys";
import { errorResponse } from "@/server/http";

/** get_order: status, next step, what we need from the company and the hand-over waiting for a check. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "orders:buy");
    return Response.json(await getAgentOrder(db, auth, (await params).id));
  } catch (err) {
    return errorResponse(err);
  }
}
