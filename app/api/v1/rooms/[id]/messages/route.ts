import { z } from "zod";
import { getDb } from "@/db";
import { authenticateAgent } from "@/server/api-keys";
import { errorResponse } from "@/server/http";
import { partnerForKey } from "@/server/partners";
import { offerInput, postMessage, roomView, sendOffer } from "@/server/rooms";

/*
 * A supplier's agent in a room, with A2A-shaped messages: {"message": {"parts": [{"kind": "text", "text": "…"},
 * {"kind": "data", "data": {"offer": {"priceEur", "basis": "firm"|"estimate", "days", "scope"}}}]}}.
 * The same filter as for people applies; the message is labelled as written by AI; an offer always waits for our team.
 */
const part = z.union([z.object({ kind: z.literal("text"), text: z.string().min(1).max(4000) }), z.object({ kind: z.literal("data"), data: z.object({ offer: offerInput }) })]);
const body = z.object({ message: z.object({ parts: z.array(part).min(1).max(4) }) });

async function who(req: Request) {
  const db = getDb();
  const auth = await authenticateAgent(db, req.headers.get("authorization"), "partner:work");
  const p = await partnerForKey(db, auth.actor.apiKeyId);
  return { db, actor: auth.actor, viewer: { side: "partner" as const, partnerId: p.id, name: p.name } };
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { db, viewer } = await who(req);
    return Response.json(await roomView(db, (await params).id, viewer));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { db, actor, viewer } = await who(req);
    const id = (await params).id;
    const b = body.parse(await req.json());
    const out: { kind: string; status: string }[] = [];
    for (const p of b.message.parts) {
      if (p.kind === "text") out.push({ kind: "text", status: (await postMessage(db, actor, id, viewer, { text: p.text }, { authorKind: "agent" })).status });
      else out.push({ kind: "offer", status: (await sendOffer(db, actor, id, viewer, p.data.offer, "agent")).status });
    }
    // A2A task state of what the agent sent: held = input-required (a person must look), else working
    return Response.json({ state: out.some((o) => o.status === "held" || o.status === "check") ? "input-required" : "working", parts: out }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
