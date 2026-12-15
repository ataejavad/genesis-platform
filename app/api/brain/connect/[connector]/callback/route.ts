import { getDb } from "@/db";
import { type Connector, finishConnect } from "@/server/brain";

// The app (Gmail, Slack) sends the company back here after sign-in; the signed state names the waiting connection.
export async function GET(req: Request, { params }: { params: Promise<{ connector: string }> }) {
  const { connector } = await params;
  const u = new URL(req.url);
  const code = u.searchParams.get("code");
  const state = u.searchParams.get("state");
  if ((connector !== "mailbox" && connector !== "team_chat") || !code || !state) return Response.redirect(new URL("/portal/company?tab=ops&connect=failed#apps", u), 302);
  try {
    const r = await finishConnect(getDb(), { type: "system", id: `connect:${connector}` }, connector as Connector, code, state);
    return Response.redirect(new URL(`${r.returnTo}?tab=ops&connect=ok#apps`, u), 302);
  } catch {
    return Response.redirect(new URL("/portal/company?tab=ops&connect=failed#apps", u), 302);
  }
}
