import { createHmac } from "node:crypto";
import type { AppAccess } from "./index";

/*
 * Signed sign-in: the app's address plus `lp_token`, an HS256 JWT signed with APP_SSO_SECRET that lives 5 minutes.
 * The white-label tool is set to trust that secret and reads who is signing in (sub, email, name, company, lang).
 */

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const TOKEN_SECONDS = 300;

export function signToken(secret: string, claims: Record<string, unknown>) {
  const head = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`;
  return `${head}.${createHmac("sha256", secret).update(head).digest("base64url")}`;
}

export function signedLaunch(secret: string): AppAccess {
  return {
    id: "signed",
    launch: (app, v, now = new Date()) => {
      const iat = Math.floor(now.getTime() / 1000);
      const token = signToken(secret, { iss: "legend-partner", aud: app.id, sub: v.userId, email: v.email, name: v.name, org: v.orgId ?? v.partnerId, lang: v.lang, iat, exp: iat + TOKEN_SECONDS });
      const u = new URL(app.url);
      u.searchParams.set("lp_token", token);
      return u.toString();
    },
  };
}
