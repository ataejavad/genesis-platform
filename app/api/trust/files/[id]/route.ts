import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { memberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getFile } from "@/server/files";
import { errorResponse } from "@/server/http";
import { partnerForUser } from "@/server/partners";
import { checkFile, type Subject } from "@/server/trust";

/** A document uploaded for a trust check: our team, or the company / supplier that uploaded it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
    const u = await getCurrentUser();
    if (!u) return new Response("Sign in first", { status: 401 });
    const db = getDb();
    const who: (Subject | "us")[] = [];
    if (u.role === "admin") who.push("us");
    const partner = await partnerForUser(db, u.id);
    if (partner) who.push({ partnerId: partner.id });
    for (const m of await db.select({ orgId: memberships.orgId }).from(memberships).where(eq(memberships.userId, u.id))) who.push({ orgId: m.orgId });
    for (const w of who) {
      const f = await checkFile(db, id, w).catch(() => null);
      if (!f) continue;
      const bytes = await getFile(f.key);
      return new Response(new Uint8Array(bytes), { headers: { "content-type": f.type, "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox" } });
    }
    return new Response("Not found", { status: 404 });
  } catch (err) {
    return errorResponse(err);
  }
}
