import { getDb } from "@/db";
import { marketWho } from "@/lib/market-session";
import { errorResponse } from "@/server/http";
import { expressInterest } from "@/server/market";

// "Interested" on a Demand or Supply listing: a signed-in company, or an outside agent with its company's key.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const who = await marketWho(req, "interest", typeof body.side === "string" ? body.side : null);
    return Response.json(await expressInterest(getDb(), who, body, { via: who.via }));
  } catch (err) {
    return errorResponse(err);
  }
}
