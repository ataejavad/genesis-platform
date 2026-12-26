import { getDb } from "@/db";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { orderPayUrl } from "@/server/payments";
import { createOrder, publicOrderGuard } from "@/server/projects";

// Public: the marketplace order conversation posts here (only with the terms box ticked). The order waits in Cockpit › Projects, where one
// click opens the customer's account and starts the project. From a supplier's sales link the body carries `link`.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    // no order (and so no payment request) without the ticked terms + DPA box (Javad 2026-12-26); buyer agents send it too
    if (body?.termsAccepted !== true) throw new AppError(400, "terms_required", "accept the terms of service and the DPA (termsAccepted: true; text at /legal#terms and /legal#dpa)");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    // a double click or an agent retrying gets the first order back, not a second account email
    const { duplicate } = await publicOrderGuard(getDb(), body, ip);
    // direct purchase + online payment on: the order screen shows "Pay now" (signed link; the request is made on the spot)
    if (duplicate) return Response.json({ ok: true, id: duplicate, duplicate: true, payUrl: await orderPayUrl(getDb(), duplicate).catch(() => null) }, { status: 200 });
    const o = await createOrder(getDb(), { type: "system", id: "marketplace" }, { ...body, source: body?.link ? "link" : "market", orgId: undefined }, { ip, ua: req.headers.get("user-agent") });
    const payUrl = await orderPayUrl(getDb(), o.id).catch(() => null);
    return Response.json({ ok: true, id: o.id, payUrl }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
