import { getDb } from "@/db";
import { authenticateAgent } from "@/server/api-keys";
import { AppError } from "@/server/errors";
import { type Who, keyWho } from "@/server/market";
import { exchangeViewer } from "./exchange-session";

/** Who acts in the marketplace: an outside agent with its company's key (Bearer, scope market:act), else the signed-in company. */
export async function marketWho(req: Request, action: string, side?: string | null): Promise<Who & { via: "api" | "site" }> {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const db = getDb();
    const a = await authenticateAgent(db, auth, "market:act");
    return { ...(await keyWho(db, a, action)), via: "api" };
  }
  const me = await exchangeViewer(side);
  if (!me) throw new AppError(401, "unauthorized", "sign in, or send your company's marketplace key");
  return { viewer: me.viewer, email: me.email, actor: me.actor, via: "site" };
}
