import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/db";
import { recordBackup } from "@/server/backup";
import { errorResponse } from "@/server/http";

// The nightly backup workflow (.github/workflows/backup.yml) reports its restore test here (Bearer CRON_SECRET).
export const dynamic = "force-dynamic";

function allowed(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(req: Request) {
  if (!allowed(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    return Response.json(await recordBackup(getDb(), await req.json()));
  } catch (err) {
    return errorResponse(err);
  }
}
