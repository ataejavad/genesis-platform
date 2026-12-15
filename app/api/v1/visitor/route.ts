import { cookies } from "next/headers";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/server/http";
import { customerOrgFor } from "@/server/portal";
import { VIEW_COOKIE } from "@/ui/site/view";
import { CONSENT_COOKIE, captureVisitor, exportVisitor, forgetVisitor, ME_COOKIE, readMe, VID_COOKIE, WHO_COOKIE } from "@/server/visitor";

// Public: the site's personalisation signals (src/server/visitor.ts decides what may be kept under the visitor's consent).
// POST = signals from this page view, GET = "my data" (the visitor's own row), DELETE = "forget me".
const opts = { path: "/", sameSite: "lax" as const, httpOnly: false, secure: process.env.NODE_ENV === "production" };

export async function POST(req: Request) {
  try {
    const jar = await cookies();
    const user = await getCurrentUser().catch(() => null);
    const mine = user ? await customerOrgFor(getDb(), user.id).catch(() => null) : null;
    const res = await captureVisitor(getDb(), await req.json(), {
      consentAll: jar.get(CONSENT_COOKIE)?.value === "all",
      me: readMe(jar.get(ME_COOKIE)?.value),
      who: jar.get(WHO_COOKIE)?.value,
      vid: jar.get(VID_COOKIE)?.value,
      org: mine ? { id: mine.org.id, name: mine.org.name, industry: mine.org.industry, country: mine.org.country } : null,
    });
    for (const c of res.cookies) jar.set(c.name, c.value, { ...opts, maxAge: c.maxAge });
    return Response.json({ changed: res.changed, recognized: !!res.recognized });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function GET() {
  try {
    const row = await exportVisitor(getDb(), (await cookies()).get(VID_COOKIE)?.value);
    return Response.json({ visitor: row });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE() {
  try {
    const jar = await cookies();
    const res = await forgetVisitor(getDb(), jar.get(VID_COOKIE)?.value);
    for (const name of [VID_COOKIE, WHO_COOKIE, ME_COOKIE, VIEW_COOKIE, "industry", "country"]) jar.delete(name);
    return Response.json(res);
  } catch (err) {
    return errorResponse(err);
  }
}
