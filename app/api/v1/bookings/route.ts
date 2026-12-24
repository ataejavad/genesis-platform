import { getDb } from "@/db";
import { bookMeeting } from "@/server/booking";
import { errorResponse } from "@/server/http";

// Public: the person pressed a slot on their private booking page (the signed token is the key).
export async function POST(req: Request) {
  try {
    const m = await bookMeeting(getDb(), await req.json().catch(() => ({})));
    return Response.json({ id: m.id, startsAt: m.startsAt }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
