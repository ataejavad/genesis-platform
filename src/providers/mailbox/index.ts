import type { Env } from "../registry";
import { chosen } from "../registry";
import { gmailMailbox } from "./gmail";

/*
 * A company's mailbox, read for its Brain (Javad 2026-12-15: the Brain must connect to Gmail and other apps).
 * MAILBOX_PROVIDER = gmail | mock (auto: gmail when GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET are set). The company
 * signs in with its own account (OAuth); we keep a sealed refresh token and read only senders, subjects and dates
 * (never the body), so the Brain learns who it works with. Outlook is one more adapter file here.
 */

export type MailItem = { id: string; fromDomain: string; subject: string; at: Date; link: string | null };
export type MailAuth = { refreshToken: string; account: string };

export type Mailbox = {
  provider: string;
  /** false = the app keys are missing; the company is told our team will switch it on */
  ready: boolean;
  /** where the company signs in; `state` comes back to our callback */
  authUrl: (state: string, redirectUri: string) => string;
  exchange: (code: string, redirectUri: string) => Promise<MailAuth>;
  /** messages after `since`, newest first, at most `max` */
  recent: (refreshToken: string, since: Date, max?: number) => Promise<MailItem[]>;
};

export function mockMailbox(items: MailItem[] = []): Mailbox {
  return {
    provider: "mock",
    ready: true,
    authUrl: (state, redirectUri) => `${redirectUri}?code=mock&state=${encodeURIComponent(state)}`,
    exchange: async () => ({ refreshToken: "mock-token", account: "mock@example.test" }),
    recent: async (_t, since, max = 50) => items.filter((i) => i.at > since).slice(0, max),
  };
}

let testMailbox: Mailbox | null = null;
/** Tests: answer with this mailbox (null resets). */
export const setMailboxForTests = (m: Mailbox | null) => {
  testMailbox = m;
};

export function mailboxFromEnv(env: Env = process.env): Mailbox {
  if (testMailbox) return testMailbox;
  return chosen("mailbox", env) === "gmail" ? gmailMailbox(env) : { ...mockMailbox(), ready: false };
}
