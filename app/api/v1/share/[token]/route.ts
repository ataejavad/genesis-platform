import { getDb } from "@/db";
import { errorResponse } from "@/server/http";
import { openShared } from "@/server/sharing";

/**
 * The same shared data as JSON, for the provider's software or AI agent (One profile, shared with consent). The
 * token is the private link's last part. Read-only; every call is logged for the company; files come with their URL.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const d = await openShared(getDb(), token, "api");
    if (!d) return Response.json({ error: "not_found", message: "This link is no longer valid. Ask the company for a new one." }, { status: 404, headers: { "x-robots-tag": "noindex" } });
    const base = new URL(req.url).origin;
    return Response.json(
      { company: d.company, provider: d.provider, purpose: d.purpose, expiresAt: d.expiresAt, details: Object.fromEntries(d.details.map((x) => [x.key, x.value])), documents: d.documents, files: d.files.map((f) => ({ ...f, url: `${base}/share/${token}/file/${f.id}` })), profile: d.profile },
      { headers: { "cache-control": "private, no-store", "x-robots-tag": "noindex" } },
    );
  } catch (err) {
    return errorResponse(err);
  }
}
