import { getDb } from "@/db";
import { handleMcp } from "@/server/mcp";

/*
 * MCP endpoint (Streamable HTTP, stateless): outside AI assistants read our public catalogue and marketplace without login;
 * marketplace writes (express_interest, post_to_market) need the company's marketplace key as Authorization: Bearer.
 * POST = JSON-RPC message or batch; GET has no server-sent stream (405), as the spec allows.
 */
export const dynamic = "force-dynamic";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, authorization, mcp-protocol-version, mcp-session-id", "access-control-allow-methods": "POST, OPTIONS" };

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }, { status: 400, headers: CORS });
  }
  const h = req.headers;
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  try {
    const out = await handleMcp(getDb(), body, { ip, client: h.get("user-agent") ?? undefined, auth: h.get("authorization") });
    if (out === null) return new Response(null, { status: 202, headers: CORS });
    return Response.json(out, { headers: CORS });
  } catch (err) {
    console.error(err);
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "internal error" } }, { status: 500, headers: CORS });
  }
}

export function GET() {
  return new Response("This MCP server answers POST requests (Streamable HTTP, JSON responses).", { status: 405, headers: { ...CORS, allow: "POST, OPTIONS" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
