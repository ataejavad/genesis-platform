import type { AnalyticsConfig } from "./index";

/*
 * PostHog, EU cloud (Frankfurt). Only the public project key is used; it is meant to be in the page.
 * The browser loads PostHog only after the visitor pressed "Accept all" (see src/ui/site/Analytics.tsx).
 */
export const POSTHOG_EU_HOST = "https://eu.i.posthog.com";

export function posthogConfig(key: string, host?: string): AnalyticsConfig {
  const api = (host?.trim() || POSTHOG_EU_HOST).replace(/\/$/, "");
  return {
    provider: "posthog",
    key,
    host: api,
    script: `${api.replace(".i.posthog.com", "-assets.i.posthog.com")}/static/array.js`,
  };
}
