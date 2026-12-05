import { SOCIAL_IDS, type SocialTarget } from "@/config/social";
import type { Env } from "../registry";
import { SocialAuthError } from "./auth-error";
import type { ChannelPost, Connected, FetchLike, NetworkAdapter } from "./index";

/*
 * Meta: Facebook page + Instagram (free). One Meta developer app (META_APP_ID / META_APP_SECRET) with Javad as admin; his own
 * page needs no App Review. One sign-in connects both: the long-lived page token (no expiry when made from a long-lived user
 * token) posts to the page, and to the Instagram Business account linked to the page.
 * META_LOGIN_CONFIG_ID: for apps that use "Facebook Login for Business" (configuration instead of scopes).
 * FACEBOOK_PAGE_ID overrides which page (default: ours, else the only one the sign-in returns).
 * Instagram takes a public JPEG URL and no clickable links (the caption says "link in bio").
 */
const SCOPES = ["pages_show_list", "pages_manage_posts", "pages_read_engagement", "business_management", "instagram_basic", "instagram_content_publish"];

type GraphError = { error?: { message?: string; code?: number; type?: string } };

export function metaNetwork(env: Env, fetchImpl: FetchLike = fetch): NetworkAdapter | null {
  if (!env.META_APP_ID || !env.META_APP_SECRET) return null;
  const v = env.META_GRAPH_VERSION || "v24.0";
  const graph = `https://graph.facebook.com/${v}`;

  async function g<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetchImpl(path.startsWith("https://") ? path : `${graph}${path}`, init);
    const json = (await res.json().catch(() => ({}))) as T & GraphError;
    if (!res.ok || json.error) {
      const e = json.error ?? {};
      const msg = `Meta: ${res.status} ${e.message ?? ""}`.slice(0, 300);
      // 190 = token invalid/expired, 102 = session, 10/200-299 = permission removed
      if (res.status === 401 || e.code === 190 || e.code === 102 || e.code === 10 || (e.code !== undefined && e.code >= 200 && e.code < 300) || e.type === "OAuthException") throw new SocialAuthError(msg);
      throw new Error(msg);
    }
    return json;
  }
  const form = (o: Record<string, string>) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });

  return {
    network: "meta",
    targets: ["facebook-page", "instagram"],
    authUrl(_target, state, redirectUri) {
      const q = new URLSearchParams({ client_id: env.META_APP_ID!, redirect_uri: redirectUri, state, response_type: "code" });
      if (env.META_LOGIN_CONFIG_ID) q.set("config_id", env.META_LOGIN_CONFIG_ID);
      else q.set("scope", SCOPES.join(","));
      return `https://www.facebook.com/${v}/dialog/oauth?${q}`;
    },
    async finish(_target, code, redirectUri): Promise<Connected[]> {
      const base = { client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET! };
      const short = await g<{ access_token: string }>(`/oauth/access_token?${new URLSearchParams({ ...base, redirect_uri: redirectUri, code })}`);
      const long = await g<{ access_token: string }>(`/oauth/access_token?${new URLSearchParams({ ...base, grant_type: "fb_exchange_token", fb_exchange_token: short.access_token })}`);
      const pages = await g<{ data: { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } }[] }>(
        `/me/accounts?${new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: long.access_token })}`,
      );
      const want = env.FACEBOOK_PAGE_ID || SOCIAL_IDS.facebookPage;
      const page = pages.data.find((p) => p.id === want) ?? (pages.data.length === 1 ? pages.data[0] : pages.data.find((p) => /legend partner/i.test(p.name)));
      if (!page) throw new SocialAuthError(`Meta: the sign-in gave no access to our Facebook page (pages seen: ${pages.data.map((p) => p.name).join(", ") || "none"}). Tick the page when Facebook asks.`);
      const out: Connected[] = [{ target: "facebook-page", token: page.access_token, subject: page.id, name: page.name, expiresAt: null }];
      const ig = page.instagram_business_account;
      if (ig?.id) out.push({ target: "instagram", token: page.access_token, subject: ig.id, name: ig.username ? `@${ig.username}` : "Instagram", expiresAt: null });
      return out;
    },
    async publish(target: SocialTarget, cred, post: ChannelPost) {
      if (target === "instagram") {
        if (!post.imageUrl) throw new Error("Instagram: a picture is required");
        const c = await g<{ id: string }>(`/${cred.subject}/media`, form({ image_url: post.imageUrl, caption: post.text, access_token: cred.token }));
        // the picture is fetched by Instagram; publish once the container is ready (usually at once for pictures)
        for (let i = 0; i < 5; i++) {
          const s = await g<{ status_code?: string }>(`/${c.id}?${new URLSearchParams({ fields: "status_code", access_token: cred.token })}`);
          if (s.status_code === "FINISHED" || !s.status_code) break;
          if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram: picture not accepted (${s.status_code})`);
          await new Promise((r) => setTimeout(r, 1500));
        }
        const p = await g<{ id: string }>(`/${cred.subject}/media_publish`, form({ creation_id: c.id, access_token: cred.token }));
        const link = await g<{ permalink?: string }>(`/${p.id}?${new URLSearchParams({ fields: "permalink", access_token: cred.token })}`).catch(() => ({ permalink: undefined }));
        return { ref: p.id, url: link.permalink };
      }
      if (post.imageUrl) {
        const caption = post.link ? `${post.text}\n\n👉 ${post.link}` : post.text;
        const r = await g<{ id: string; post_id?: string }>(`/${cred.subject}/photos`, form({ url: post.imageUrl, caption, access_token: cred.token }));
        const id = r.post_id ?? r.id;
        return { ref: id, url: `https://www.facebook.com/${id}` };
      }
      const r = await g<{ id: string }>(`/${cred.subject}/feed`, form({ message: post.text, ...(post.link ? { link: post.link } : {}), access_token: cred.token }));
      return { ref: r.id, url: `https://www.facebook.com/${r.id}` };
    },
  };
}
