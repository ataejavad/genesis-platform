import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { memberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { currentGuest } from "@/lib/guest-session";
import { guestViewer } from "@/server/guests";
import { getFile } from "@/server/files";
import { errorResponse } from "@/server/http";
import { partnerForUser } from "@/server/partners";
import { roomFile, type Viewer } from "@/server/rooms";

/**
 * A file shared in a room, or its translated copy (?lang=it). Only members who may read that message get it: our
 * team, the customer's people, the supplier in that room (held files reach the other side only after our check).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    const lang = new URL(req.url).searchParams.get("lang");
    const u = await getCurrentUser();
    // an outside person in the room without an account (guest entry) opens files with the guest session
    const g = u ? null : await currentGuest();
    if (!u && !g) return new Response("Sign in first", { status: 401 });
    const db = getDb();
    const viewers: Viewer[] = [];
    if (g) viewers.push(guestViewer(g));
    if (u) {
      if (u.role === "admin") viewers.push({ side: "us", name: u.name });
      const partner = await partnerForUser(db, u.id);
      if (partner) viewers.push({ side: "partner", partnerId: partner.id, name: u.name });
      for (const m of await db.select({ orgId: memberships.orgId }).from(memberships).where(eq(memberships.userId, u.id))) viewers.push({ side: "customer", orgId: m.orgId, name: u.name });
    }
    for (const v of viewers) {
      const f = await roomFile(db, id, v, lang && /^[a-z]{2}$/.test(lang) ? lang : null).catch(() => null);
      if (!f) continue;
      const bytes = await getFile(f.key);
      return new Response(new Uint8Array(bytes), {
        headers: { "content-type": f.type, "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox" },
      });
    }
    return new Response("Not found", { status: 404 });
  } catch (err) {
    return errorResponse(err);
  }
}
