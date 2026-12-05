import { SOCIAL_IDS, type SocialTarget } from "@/config/social";
import type { Env } from "../registry";
import { SocialAuthError } from "./auth-error";
import type { ChannelPost, Connected, Credential, FetchLike, NetworkAdapter } from "./index";

/*
 * LinkedIn (free).
 * - Your profile: a LinkedIn developer app with the products "Share on LinkedIn" + "Sign In with LinkedIn using OpenID
 *   Connect" (self-serve, instant). Scope w_member_social. Keys LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET.
 * - Company page: scope w_organization_social from the "Community Management API", which LinkedIn grants only to registered
 *   companies and only on an app with no other product, so it may be a second app: LINKEDIN_PAGE_CLIENT_ID / _SECRET
 *   (falls back to the first app's keys). LINKEDIN_ORG_ID overrides the page id.
 * Tokens live 60 days (no refresh token outside LinkedIn partner programmes): Javad reconnects with one click.
 * Posts use the UGC Posts API (v2, unversioned): text + a link preview, or text + an uploaded picture.
 */
const AUTH = "https://www.linkedin.com/oauth/v2";
const API = "https://api.linkedin.com/v2";

type Keys = { id: string; secret: string };

function keysFor(target: SocialTarget, env: Env): Keys | null {
  const page = target === "linkedin-page";
  const id = (page && env.LINKEDIN_PAGE_CLIENT_ID) || env.LINKEDIN_CLIENT_ID;
  const secret = (page && env.LINKEDIN_PAGE_CLIENT_SECRET) || env.LINKEDIN_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

async function call(f: FetchLike, url: string, init: RequestInit, what: string) {
  const res = await f(url, init);
  if (res.status === 401 || res.status === 403) throw new SocialAuthError(`LinkedIn ${what}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  if (!res.ok) throw new Error(`LinkedIn ${what}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res;
}

export function linkedinNetwork(env: Env, fetchImpl: FetchLike = fetch): NetworkAdapter | null {
  if (!keysFor("linkedin-personal", env)) return null;
  const org = env.LINKEDIN_ORG_ID || SOCIAL_IDS.linkedinOrg;
  const headers = (token: string) => ({ Authorization: `Bearer ${token}`, "X-Restli-Protocol-Version": "2.0.0", "Content-Type": "application/json" });

  async function uploadImage(cred: Credential, imageUrl: string) {
    const reg = await call(fetchImpl, `${API}/assets?action=registerUpload`, {
      method: "POST",
      headers: headers(cred.token),
      body: JSON.stringify({ registerUploadRequest: { recipes: ["urn:li:digitalmediaRecipe:feedshare-image"], owner: cred.subject, serviceRelationships: [{ relationshipType: "OWNER", identifier: "urn:li:userGeneratedContent" }] } }),
    }, "image register");
    const v = ((await reg.json()) as { value: { asset: string; uploadMechanism: Record<string, { uploadUrl: string }> } }).value;
    const uploadUrl = v.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"]?.uploadUrl;
    const img = await fetchImpl(imageUrl);
    if (!img.ok || !uploadUrl) throw new Error(`LinkedIn image: picture not readable (${img.status})`);
    await call(fetchImpl, uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${cred.token}`, "Content-Type": img.headers.get("content-type") ?? "image/jpeg" }, body: await img.arrayBuffer() }, "image upload");
    return v.asset;
  }

  return {
    network: "linkedin",
    targets: ["linkedin-personal", "linkedin-page"],
    authUrl(target, state, redirectUri) {
      const k = keysFor(target, env)!;
      const scope = target === "linkedin-page" ? "w_organization_social r_organization_social" : "openid profile w_member_social";
      return `${AUTH}/authorization?${new URLSearchParams({ response_type: "code", client_id: k.id, redirect_uri: redirectUri, state, scope })}`;
    },
    async finish(target, code, redirectUri): Promise<Connected[]> {
      const k = keysFor(target, env)!;
      const res = await call(fetchImpl, `${AUTH}/accessToken`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: k.id, client_secret: k.secret }).toString(),
      }, "sign-in");
      const t = (await res.json()) as { access_token: string; expires_in?: number };
      const expiresAt = new Date(Date.now() + (t.expires_in ?? 60 * 86400) * 1000);
      if (target === "linkedin-page") return [{ target, token: t.access_token, subject: `urn:li:organization:${org}`, name: "Legend Partner (company page)", expiresAt }];
      const me = (await (await call(fetchImpl, `${API}/userinfo`, { headers: { Authorization: `Bearer ${t.access_token}` } }, "profile")).json()) as { sub: string; name?: string };
      return [{ target, token: t.access_token, subject: `urn:li:person:${me.sub}`, name: me.name ?? "LinkedIn profile", expiresAt }];
    },
    async publish(_target, cred, post: ChannelPost) {
      const asset = post.imageUrl ? await uploadImage(cred, post.imageUrl) : null;
      const media = asset ? [{ status: "READY", media: asset }] : post.link ? [{ status: "READY", originalUrl: post.link }] : [];
      const body = {
        author: cred.subject,
        lifecycleState: "PUBLISHED",
        specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text: post.text }, shareMediaCategory: asset ? "IMAGE" : media.length ? "ARTICLE" : "NONE", ...(media.length ? { media } : {}) } },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
      };
      const res = await call(fetchImpl, `${API}/ugcPosts`, { method: "POST", headers: headers(cred.token), body: JSON.stringify(body) }, "post");
      const ref = res.headers.get("x-restli-id") ?? ((await res.json().catch(() => ({}))) as { id?: string }).id ?? "";
      return { ref, url: ref ? `https://www.linkedin.com/feed/update/${ref}/` : undefined };
    },
  };
}
