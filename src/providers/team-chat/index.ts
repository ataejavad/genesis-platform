import type { Env } from "../registry";
import { chosen } from "../registry";
import { slackTeamChat } from "./slack";

/*
 * The company's team chat (Javad 2026-12-15: the Brain must connect to Slack and other apps, both ways).
 * TEAM_CHAT_PROVIDER = slack | mock (auto: slack when SLACK_CLIENT_ID + SLACK_CLIENT_SECRET are set). In: messages of
 * the one channel the company picks become linked items in its Brain. Out: the Brain posts what it learned and what
 * waits for the company. Microsoft Teams or Google Chat is one more adapter file here.
 */

export type ChatItem = { id: string; text: string; at: Date; link: string | null };
export type ChatAuth = { token: string; team: string; channel: string | null; channelName: string | null };

export type TeamChat = {
  provider: string;
  ready: boolean;
  authUrl: (state: string, redirectUri: string) => string;
  exchange: (code: string, redirectUri: string) => Promise<ChatAuth>;
  recent: (token: string, channel: string, since: Date, max?: number) => Promise<ChatItem[]>;
  post: (token: string, channel: string, text: string) => Promise<void>;
};

export function mockTeamChat(items: ChatItem[] = [], posted: string[] = []): TeamChat {
  return {
    provider: "mock",
    ready: true,
    authUrl: (state, redirectUri) => `${redirectUri}?code=mock&state=${encodeURIComponent(state)}`,
    exchange: async () => ({ token: "mock-token", team: "Mock workspace", channel: "C1", channelName: "general" }),
    recent: async (_t, _c, since, max = 50) => items.filter((i) => i.at > since).slice(0, max),
    post: async (_t, _c, text) => {
      posted.push(text);
    },
  };
}

let testChat: TeamChat | null = null;
/** Tests: answer with this team chat (null resets). */
export const setTeamChatForTests = (c: TeamChat | null) => {
  testChat = c;
};

export function teamChatFromEnv(env: Env = process.env): TeamChat {
  if (testChat) return testChat;
  return chosen("team_chat", env) === "slack" ? slackTeamChat(env) : { ...mockTeamChat(), ready: false };
}
