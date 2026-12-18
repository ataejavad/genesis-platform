import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { openSharedFile } from "@/server/sharing";

/** One file a company shared through its private link (only while access is open; every download is logged). */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  try {
    const { token, id } = await params;
    const f = /^[0-9a-f-]{36}$/.test(id) ? await openSharedFile(getDb(), token, id) : null;
    if (!f) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(f.bytes), {
      headers: { "content-type": f.type, "content-disposition": `attachment; filename="${encodeURIComponent(f.name)}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox", "x-robots-tag": "noindex" },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
