import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { previewPersona } from "@/server/persona-preview";
import { bumpFunnel } from "@/server/funnel";

// Public: the hero's 60-second check. Read-only (nothing stored); saving the result goes through /api/v1/leads.
export async function POST(req: Request) {
  try {
    const db = getDb();
    const result = await previewPersona(db, await req.json());
    // funnel: one more visitor got the 60-second result (anonymous count; a failed count never blocks the answer)
    await bumpFunnel(db, "check_result").catch(() => {});
    return Response.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
