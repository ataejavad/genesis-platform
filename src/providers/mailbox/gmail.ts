import type { Env } from "../registry";
import type { MailAuth, Mailbox, MailItem } from "./index";

/*
 * Gmail (Google OAuth + Gmail API, plain fetch). Scope gmail.metadata: headers only, never bodies or attachments.
 * Google lets an unverified app sign in up to 100 test users; more needs Google's app verification.
 */
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const SCOPES = "https://www.googleapis.com/auth/gmail.metadata openid email";

const domainOf = (from: string) => from.match(/@([\w.-]+)/)?.[1]?.toLowerCase() ?? "";

export function gmailMailbox(env: Env = process.env, fetchImpl: typeof fetch = fetch): Mailbox {
  const id = env.GOOGLE_CLIENT_ID ?? "";
  const secret = env.GOOGLE_CLIENT_SECRET ?? "";
  async function token(body: Record<string, string>) {
    const r = await fetchImpl(TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }) });
    const j = (await r.json()) as { access_token?: string; refresh_token?: string; id_token?: string; error?: string };
    if (!r.ok || !j.access_token) throw new Error(`Google sign-in failed: ${j.error ?? r.status}`);
    return j;
  }
  return {
    provider: "gmail",
    ready: Boolean(id && secret),
    authUrl: (state, redirectUri) => `${AUTH}?${new URLSearchParams({ client_id: id, redirect_uri: redirectUri, response_type: "code", scope: SCOPES, access_type: "offline", prompt: "consent", state })}`,
    async exchange(code, redirectUri): Promise<MailAuth> {
      const j = await token({ code, grant_type: "authorization_code", redirect_uri: redirectUri });
      if (!j.refresh_token) throw new Error("Google gave no lasting access; sign in again and allow access");
      const claims = j.id_token ? (JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString()) as { email?: string }) : {};
      return { refreshToken: j.refresh_token, account: claims.email ?? "Gmail" };
    },
    async recent(refreshToken, since, max = 50): Promise<MailItem[]> {
      const { access_token } = await token({ refresh_token: refreshToken, grant_type: "refresh_token" });
      const h = { authorization: `Bearer ${access_token}` };
      const q = `after:${Math.floor(since.getTime() / 1000)}`;
      const list = (await (await fetchImpl(`${API}/messages?${new URLSearchParams({ q, maxResults: String(max) })}`, { headers: h })).json()) as { messages?: { id: string }[] };
      const out: MailItem[] = [];
      for (const m of list.messages ?? []) {
        const msg = (await (await fetchImpl(`${API}/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, { headers: h })).json()) as { internalDate?: string; payload?: { headers?: { name: string; value: string }[] } };
        const head = (n: string) => msg.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
        out.push({ id: m.id, fromDomain: domainOf(head("from")), subject: head("subject").slice(0, 200), at: new Date(Number(msg.internalDate ?? Date.now())), link: `https://mail.google.com/mail/u/0/#all/${m.id}` });
      }
      return out;
    },
  };
}
