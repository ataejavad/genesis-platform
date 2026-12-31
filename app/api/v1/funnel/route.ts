import { getDb } from "@/db";
import { bumpFunnel, funnelInput } from "@/server/funnel";
import { errorResponse } from "@/server/http";

// Public: the browser reports one anonymous funnel step of the free company check (no personal data, no cookie).
export async function POST(req: Request) {
  try {
    const { step } = funnelInput.parse(await req.json());
    await bumpFunnel(getDb(), step);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
