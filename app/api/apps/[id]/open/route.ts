import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { memberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { LANG_COOKIE } from "@/lib/portal-auth";
import { launchApp } from "@/server/custom-apps";
import { errorResponse } from "@/server/http";
import { partnerForUser } from "@/server/partners";

/**
 * Our launch link for an app in "My apps" (Javad 2026-12-17). The customer never sees where the app lives: this
 * route checks who asks, counts the opening and sends them on, signed in by the app's access adapter. The frame on
 * /portal/apps/<id> and the "new tab" button both point here, so the vendor behind it is swapped in one row.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const u = await getCurrentUser();
    if (!u) return new Response("Sign in first", { status: 401 });
    if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    const db = getDb();
    const orgIds = (await db.select({ orgId: memberships.orgId }).from(memberships).where(eq(memberships.userId, u.id))).map((m) => m.orgId);
    const partner = await partnerForUser(db, u.id);
    const lang = (await cookies()).get(LANG_COOKIE)?.value ?? "en";
    const r = await launchApp(db, id, { userId: u.id, email: u.email, name: u.name, lang, orgIds, partnerId: partner?.id ?? null, admin: u.role === "admin" });
    if (!r) return new Response("Not found", { status: 404 });
    return new Response(null, { status: 302, headers: { location: r.url, "cache-control": "private, no-store", "referrer-policy": "no-referrer" } });
  } catch (err) {
    return errorResponse(err);
  }
}
