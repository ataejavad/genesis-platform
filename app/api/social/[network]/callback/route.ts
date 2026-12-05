import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { socialFromEnv } from "@/providers/social";
import { AppError } from "@/server/errors";
import { finishConnect, isAuthError } from "@/server/social";

// The network sends Javad back here after he allowed posting ("Authorized redirect URL" in the developer app).
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ network: string }> }) {
  const user = await requireAdmin();
  const { network } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const back = (k: string, v: string) => NextResponse.redirect(new URL(`/cockpit/media?${k}=${encodeURIComponent(v.slice(0, 300))}#accounts`, req.url));
  if (q.get("error")) return back("social_error", q.get("error_description") ?? q.get("error") ?? "cancelled");
  try {
    const got = await finishConnect(getDb(), { type: "user", id: user.id }, socialFromEnv(), network, q.get("code") ?? "", q.get("state") ?? "");
    return back("connected", got.map((g) => g.name).join(", "));
  } catch (err) {
    if (err instanceof AppError || isAuthError(err)) return back("social_error", (err as Error).message);
    throw err;
  }
}
