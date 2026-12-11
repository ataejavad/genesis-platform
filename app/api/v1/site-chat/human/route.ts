import { cookies } from "next/headers";
import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { requestHuman } from "@/server/site-chat";

// Public: "talk to a person" from the corner chat. Email + explicit consent; a honeypot holds back bots.
export async function POST(req: Request) {
  try {
    const visitor = (await cookies()).get("lp_vid")?.value ?? null;
    return Response.json(await requestHuman(getDb(), { type: "system", id: "public-site" }, await req.json(), visitor), { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
