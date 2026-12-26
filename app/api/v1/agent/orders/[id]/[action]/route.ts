import { getDb } from "@/db";
import { agentCancel, agentInput, agentRate, agentReview } from "@/server/agent-buy";
import { authenticateAgent } from "@/server/api-keys";
import { AppError } from "@/server/errors";
import { errorResponse } from "@/server/http";

// The buying agent acts on its order: input (provide_input), review (approve / request_changes), rate, cancel.
const ACTIONS = { input: agentInput, review: agentReview, rate: agentRate, cancel: agentCancel } as const;

export async function POST(req: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  try {
    const { id, action } = await params;
    const fn = ACTIONS[action as keyof typeof ACTIONS];
    if (!fn) throw new AppError(404, "not_found", "actions: input, review, rate, cancel");
    const db = getDb();
    const auth = await authenticateAgent(db, req.headers.get("authorization"), "orders:buy");
    const body = await req.json().catch(() => ({}));
    return Response.json(await fn(db, auth, id, body));
  } catch (err) {
    return errorResponse(err);
  }
}
