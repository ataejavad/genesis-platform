import { cookies, headers } from "next/headers";
import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { siteChatTurn } from "@/server/site-chat";

// Public: one turn of the corner "Ask us" chat. Always answers (AI within caps, else built-in answers).
export async function POST(req: Request) {
  try {
    const h = await headers();
    const visitor = (await cookies()).get("lp_vid")?.value ?? null;
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    return Response.json(await siteChatTurn(getDb(), await req.json(), { brand: process.env.SITE_NAME ?? "Legend Partner", visitor, ip }));
  } catch (err) {
    return errorResponse(err);
  }
}
