import type { SocialNetwork, SocialTarget } from "@/config/social";
import type { Env } from "../registry";
import { linkedinNetwork } from "./linkedin";
import { manualHandOver } from "./manual";
import { metaNetwork } from "./meta";
import { SocialAuthError } from "./auth-error";

/*
 * Where an approved social post goes (Javad 2026-12-01: every network, by itself).
 * The channels are listed in src/config/social.ts. Each network has one adapter here with the same three verbs:
 *   authUrl  : where Javad signs in once (Cockpit › Media › Accounts › Connect)
 *   finish   : turns the sign-in into tokens, one per account it covers (Meta: Facebook page + Instagram)
 *   publish  : posts one channel's version of the text (and picture)
 * A network adapter exists only when its app keys are set (LINKEDIN_CLIENT_ID… / META_APP_ID…); without them, and for
 * SOCIAL_PROVIDER=manual, the post is handed over: the phone gets the text and a link to the network's composer.
 * Tokens are stored encrypted by src/server/social.ts, never in env (LinkedIn's expire every 60 days).
 * Adding a network = one adapter file + an entry in NETWORKS + a channel in src/config/social.ts.
 */

/** text = the company-page version; personalText = the founder-profile version (LinkedIn posts go out on both, Javad 2026-11-28) */
export type SocialPost = { id: string; channel: "linkedin" | "youtube"; text: string; personalText?: string | null; link: string | null };

/** handed: a person finishes it (`shareUrl` opens the filled-in composer, null = copy the text). */
export type PublishResult = { mode: "posted"; ref: string; url?: string } | { mode: "handed"; shareUrl: string | null };

/** One channel's version, already adapted (length, link, hashtags) by src/server/social.ts#adaptFor. */
export type ChannelPost = { id: string; text: string; link: string | null; imageUrl: string | null };

/** A connected account: the token is only ever held in memory here and encrypted at rest. */
export type Credential = { token: string; subject: string; name: string; expiresAt: Date | null };
export type Connected = Credential & { target: SocialTarget };

export { SocialAuthError } from "./auth-error";

export type NetworkAdapter = {
  network: SocialNetwork;
  /** the channels one sign-in of this network can connect */
  targets: SocialTarget[];
  authUrl: (target: SocialTarget, state: string, redirectUri: string) => string;
  finish: (target: SocialTarget, code: string, redirectUri: string) => Promise<Connected[]>;
  publish: (target: SocialTarget, cred: Credential, post: ChannelPost) => Promise<{ ref: string; url?: string }>;
};

export type SocialPublisher = {
  provider: string;
  /** the adapter of a network, or null when its app keys are missing / hand-over is forced */
  network: (n: SocialNetwork) => NetworkAdapter | null;
  /** the by-hand way: LinkedIn opens with the personal text written; other channels: copy the text */
  handOver: (p: SocialPost) => Promise<PublishResult>;
};

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Networks with an adapter; a network missing here is "planned" in the cockpit. */
const NETWORKS: Partial<Record<SocialNetwork, (env: Env, f?: FetchLike) => NetworkAdapter | null>> = {
  linkedin: linkedinNetwork,
  meta: metaNetwork,
};

export function socialFromEnv(env: Env = process.env, fetchImpl?: FetchLike): SocialPublisher {
  const mode = env.SOCIAL_PROVIDER?.trim();
  if (mode === "mock") return mockPublisher();
  const forced = mode === "manual";
  return {
    provider: forced ? "manual" : "api",
    network: (n) => (forced ? null : (NETWORKS[n]?.(env, fetchImpl) ?? null)),
    handOver: async (p) => manualHandOver(p),
  };
}

/** Which networks have their app keys (Cockpit › Media › Accounts). */
export function networkReady(n: SocialNetwork, env: Env = process.env) {
  return Boolean(NETWORKS[n]?.(env));
}

/**
 * Tests: `handed` (default) hands everything over; `posted` posts on every channel; `fail` makes one channel's post
 * fail with a sign-in error ("auth") or a passing error ("error").
 */
export function mockPublisher(mode: "posted" | "handed" = "handed", fail: Partial<Record<SocialTarget, "auth" | "error">> = {}): SocialPublisher & { published: SocialPost[]; posted: { target: SocialTarget; post: ChannelPost }[] } {
  const published: SocialPost[] = [];
  const posted: { target: SocialTarget; post: ChannelPost }[] = [];
  const adapter = (network: SocialNetwork): NetworkAdapter => ({
    network,
    targets: network === "linkedin" ? ["linkedin-personal", "linkedin-page"] : network === "meta" ? ["facebook-page", "instagram"] : ["tiktok"],
    authUrl: (target, state, redirectUri) => `https://auth.test/${network}?target=${target}&state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
    finish: async (target, code) => {
      if (code === "bad") throw new SocialAuthError("code refused");
      const ts: SocialTarget[] = network === "meta" ? ["facebook-page", "instagram"] : [target];
      return ts.map((t) => ({ target: t, token: `tok-${t}-${code}`, subject: `subject-${t}`, name: `Test ${t}`, expiresAt: network === "linkedin" ? new Date(Date.now() + 60 * 864e5) : null }));
    },
    publish: async (target, _cred, post) => {
      if (fail[target] === "auth") throw new SocialAuthError(`${target}: token expired`);
      if (fail[target] === "error") throw new Error(`${target}: network down`);
      posted.push({ target, post });
      return { ref: `mock-${target}-${posted.length}`, url: `https://social.test/${target}/${posted.length}` };
    },
  });
  return {
    provider: "mock",
    published,
    posted,
    network: (n) => (mode === "posted" ? adapter(n) : null),
    async handOver(p) {
      published.push(p);
      return { mode: "handed", shareUrl: p.channel === "linkedin" ? `https://share.test/${p.id}` : null };
    },
  };
}
