import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { socialFromEnv } from "@/providers/social";
import { AppError } from "@/server/errors";
import { connectUrl } from "@/server/social";

// Cockpit › Media › Accounts › Connect: sends Javad to the network's own sign-in page (?target=<channel>).
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireAdmin();
  const target = new URL(req.url).searchParams.get("target") ?? "";
  try {
    return NextResponse.redirect(connectUrl(socialFromEnv(), target, user.id));
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    return NextResponse.redirect(new URL(`/cockpit/media?social_error=${encodeURIComponent(err.message)}#accounts`, req.url));
  }
}
