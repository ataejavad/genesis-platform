import { cookies } from "next/headers";
import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { submitListing } from "@/server/marketplace";
import { VID_COOKIE } from "@/server/visitor";

// Public: "List your company". Stored as pending; Javad approves before anything is public.
export async function POST(req: Request) {
  try {
    const r = await submitListing(getDb(), await req.json(), { vid: (await cookies()).get(VID_COOKIE)?.value });
    return Response.json({ ok: true, id: r.slug }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
