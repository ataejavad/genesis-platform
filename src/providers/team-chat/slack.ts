import type { Env } from "../registry";
import type { ChatAuth, ChatItem, TeamChat } from "./index";

/*
 * Slack (OAuth v2 + Web API, plain fetch, no SDK). "Add to Slack" with an incoming webhook: the person picks one
 * channel; the bot reads that channel's history (channels:history) and posts there (incoming-webhook / chat:write).
 */
const AUTH = "https://slack.com/oauth/v2/authorize";
const API = "https://slack.com/api";
const SCOPES = "incoming-webhook,chat:write,channels:history,channels:read";

export function slackTeamChat(env: Env = process.env, fetchImpl: typeof fetch = fetch): TeamChat {
  const id = env.SLACK_CLIENT_ID ?? "";
  const secret = env.SLACK_CLIENT_SECRET ?? "";
  const call = async <T>(method: string, token: string, params: Record<string, string>, post = false): Promise<T> => {
    const r = post
      ? await fetchImpl(`${API}/${method}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=utf-8" }, body: JSON.stringify(params) })
      : await fetchImpl(`${API}/${method}?${new URLSearchParams(params)}`, { headers: { authorization: `Bearer ${token}` } });
    const j = (await r.json()) as T & { ok: boolean; error?: string };
    if (!j.ok) throw new Error(`Slack ${method}: ${j.error ?? r.status}`);
    return j;
  };
  return {
    provider: "slack",
    ready: Boolean(id && secret),
    authUrl: (state, redirectUri) => `${AUTH}?${new URLSearchParams({ client_id: id, scope: SCOPES, redirect_uri: redirectUri, state })}`,
    async exchange(code, redirectUri): Promise<ChatAuth> {
      const r = await fetchImpl(`${API}/oauth.v2.access`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: id, client_secret: secret, code, redirect_uri: redirectUri }) });
      const j = (await r.json()) as { ok: boolean; error?: string; access_token?: string; team?: { name?: string }; incoming_webhook?: { channel_id?: string; channel?: string } };
      if (!j.ok || !j.access_token) throw new Error(`Slack sign-in failed: ${j.error ?? r.status}`);
      return { token: j.access_token, team: j.team?.name ?? "Slack", channel: j.incoming_webhook?.channel_id ?? null, channelName: j.incoming_webhook?.channel ?? null };
    },
    async recent(token, channel, since, max = 50): Promise<ChatItem[]> {
      const j = await call<{ messages?: { ts: string; text?: string; subtype?: string }[] }>("conversations.history", token, { channel, oldest: String(since.getTime() / 1000), limit: String(max) });
      return (j.messages ?? []).filter((m) => !m.subtype && m.text).map((m) => ({ id: m.ts, text: (m.text ?? "").slice(0, 500), at: new Date(Number(m.ts) * 1000), link: null }));
    },
    async post(token, channel, text) {
      await call("chat.postMessage", token, { channel, text }, true);
    },
  };
}
