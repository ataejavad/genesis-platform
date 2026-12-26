import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { createOrder } from "@/server/projects";

// Public: the marketplace order conversation posts here. The order waits in Cockpit › Projects, where one
// click opens the customer's account and starts the project. From a supplier's sales link the body carries `link`.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const o = await createOrder(getDb(), { type: "system", id: "marketplace" }, { ...body, source: body?.link ? "link" : "market", orgId: undefined }, { ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null, ua: req.headers.get("user-agent") });
    return Response.json({ ok: true, id: o.id }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
