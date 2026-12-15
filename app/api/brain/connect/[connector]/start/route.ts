import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { requireCustomer } from "@/lib/portal-auth";
import { type Connector, startConnect } from "@/server/brain";
import { errorResponse } from "@/server/http";

// "Connect" on Persona › Operations › Connected apps: the company signs in with its own app (Gmail, Slack).
export async function GET(req: Request, { params }: { params: Promise<{ connector: string }> }) {
  try {
    const { connector } = await params;
    if (connector !== "mailbox" && connector !== "team_chat") return new Response("not found", { status: 404 });
    const side = new URL(req.url).searchParams.get("side") === "partner" ? "partner" : "portal";
    let orgId: string;
    let userId: string;
    if (side === "partner") {
      const p = await requirePartner();
      if (p.viewingAs || !p.partner.orgId) return new Response("forbidden", { status: 403 });
      orgId = p.partner.orgId;
      userId = p.user.id;
    } else {
      const c = await requireCustomer();
      if (c.viewingAs) return new Response("forbidden", { status: 403 });
      orgId = c.org.id;
      userId = c.user.id;
    }
    const r = await startConnect(getDb(), { type: "user", id: userId }, orgId, connector as Connector, side === "partner" ? "/partner/persona" : "/portal/company");
    return Response.redirect(r.url, 302);
  } catch (err) {
    return errorResponse(err);
  }
}
