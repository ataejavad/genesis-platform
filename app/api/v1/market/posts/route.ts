import { getDb } from "@/db";
import { marketWho } from "@/lib/market-session";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";
import { postFromAgent } from "@/server/market";

// An outside agent posts a demand or a supply for its company (key with scope market:act). People use the two-door chat.
export async function POST(req: Request) {
  try {
    if (!req.headers.get("authorization")) throw new AppError(401, "unauthorized", "send your company's marketplace key");
    const who = await marketWho(req, "post");
    return Response.json({ status: "posted", ...(await postFromAgent(getDb(), who, await req.json())) });
  } catch (err) {
    return errorResponse(err);
  }
}
