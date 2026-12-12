import { cookies } from "next/headers";
import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { submitCustomRequest } from "@/server/custom-requests";
import { VID_COOKIE } from "@/server/visitor";

// Public: "A dedicated solution for your company". Email + explicit consent; honeypot; capped per caller per hour.
export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
    const visitor = (await cookies()).get(VID_COOKIE)?.value ?? null;
    return Response.json({ ok: true, ...(await submitCustomRequest(getDb(), await req.json(), { ip, visitor })) }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
