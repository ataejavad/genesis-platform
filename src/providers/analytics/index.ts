import type { Env } from "../registry";
import { chosen } from "../registry";
import { posthogConfig } from "./posthog";

/*
 * Product analytics (Javad 2026-10-22: max tracking within GDPR consent). ANALYTICS_PROVIDER = posthog | none.
 * The server reads the config; the browser loader (src/ui/site/Analytics.tsx) starts it only when the visitor
 * accepted all cookies, and stops capturing when they withdraw. "none" = nothing is loaded.
 */
export type AnalyticsConfig = {
  provider: string;
  /** public project key (safe in the page) */
  key: string;
  /** where events go */
  host: string;
  /** the browser library */
  script: string;
};

export function analyticsFromEnv(env: Env = process.env): AnalyticsConfig | null {
  switch (chosen("analytics", env)) {
    case "posthog":
      return env.POSTHOG_KEY ? posthogConfig(env.POSTHOG_KEY, env.POSTHOG_HOST) : null;
    default:
      return null;
  }
}
