import { getDb } from "@/db";
import { exchangeViewer } from "@/lib/exchange-session";
import { answerIntro } from "@/server/exchange";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";

// Double opt-in: the owner of the need or the offer says yes or no to a match.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await req.json()) as { answer?: string; side?: string };
    const me = await exchangeViewer(body.side);
    if (!me) throw new AppError(401, "unauthorized", "sign in first");
    if (body.answer !== "yes" && body.answer !== "no") throw new AppError(400, "invalid", "answer must be yes or no");
    return Response.json(await answerIntro(getDb(), me.actor, me.viewer, id, body.answer === "yes"));
  } catch (err) {
    return errorResponse(err);
  }
}
