import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { memberships } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/server/http";
import { partnerForUser } from "@/server/partners";
import { openWorkspaceFile } from "@/server/workspace";

/**
 * A file from the chat workspace. The team gets every file; a customer's people only their company's files, a
 * partner only their own. Opening a file from the other side marks it seen.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const u = await getCurrentUser();
    if (!u) return new Response("Sign in first", { status: 401 });
    const db = getDb();
    const orgIds = (await db.select({ orgId: memberships.orgId }).from(memberships).where(eq(memberships.userId, u.id))).map((m) => m.orgId);
    const partner = await partnerForUser(db, u.id);
    const f = /^[0-9a-f-]{36}$/.test(id) ? await openWorkspaceFile(db, id, { admin: u.role === "admin", orgIds, partnerId: partner?.id ?? null }) : null;
    if (!f) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(f.bytes), {
      headers: { "content-type": f.row.type, "content-disposition": `inline; filename="${encodeURIComponent(f.row.name)}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox" },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
