import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { submitInvestorInterest } from "@/server/investors";

// Public: "register your interest" on /investors (phase A, no offer). Name + email + explicit consent; honeypot;
// capped per caller per hour.
export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
    return Response.json({ ok: true, ...(await submitInvestorInterest(getDb(), await req.json(), { ip })) }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
