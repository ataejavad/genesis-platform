import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { previewPersona } from "@/server/persona-preview";

// Public: the hero's 60-second check. Read-only (nothing stored); saving the result goes through /api/v1/leads.
export async function POST(req: Request) {
  try {
    return Response.json(await previewPersona(getDb(), await req.json()));
  } catch (err) {
    return errorResponse(err);
  }
}
