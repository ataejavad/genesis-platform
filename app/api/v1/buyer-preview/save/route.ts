import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { saveBuyerPreview } from "@/server/buyer-preview";

// Public: the visitor asks for the list by email (consent ticked). Spam is held back by a honeypot and the signed preview.
export async function POST(req: Request) {
  try {
    return Response.json(await saveBuyerPreview(getDb(), { type: "system", id: "public-site" }, await req.json()), { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
