import { getDb } from "@/db";
import { requestOrder } from "@/server/agent-buy";
import { authenticateAgent } from "@/server/api-keys";
import { errorResponse } from "@/server/http";

/**
 * create_order for a company's buying agent (scope orders:buy, order loop C). Checked against the key's caps; nothing
 * is bought until a person of the company confirms it in the portal. Body: { packageSlug, note?, vat?, idempotencyKey? }.
 */
export async function POST(req: Request) {
  try {
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "orders:buy");
    const r = await requestOrder(db, auth, await req.json());
    return Response.json(r, { status: "duplicate" in r && r.duplicate ? 200 : 202 });
  } catch (err) {
    return errorResponse(err);
  }
}
