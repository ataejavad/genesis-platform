import { cookies, headers } from "next/headers";
import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { previewBuyers } from "@/server/buyer-preview";

export const maxDuration = 60;

// Public: the home hero's free buyer preview (website + who buys + where → a few real companies). Capped per visitor and per day.
export async function POST(req: Request) {
  try {
    const h = await headers();
    const visitor = (await cookies()).get("lp_vid")?.value ?? null;
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    return Response.json(await previewBuyers(getDb(), await req.json(), { ip, visitor: visitor && visitor !== "anonymous" ? visitor : null }));
  } catch (err) {
    return errorResponse(err);
  }
}
