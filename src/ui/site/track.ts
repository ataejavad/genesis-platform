// Product analytics events from the public site. Sent only when the analytics library is loaded, which happens
// only after "Accept all" (src/ui/site/Analytics.tsx); otherwise nothing leaves the browser.
type Ph = { __loaded?: boolean; capture: (event: string, props?: Record<string, unknown>) => void; register: (props: Record<string, unknown>) => void };

export function track(event: string, props: Record<string, unknown> = {}) {
  const ph = (window as Window & { posthog?: Ph }).posthog;
  if (ph?.__loaded) ph.capture(event, props);
}

/** A/B test of the home hero: the variant goes on every event of the visitor once analytics is on. */
export function heroExperiment(variant: string) {
  const ph = (window as Window & { posthog?: Ph }).posthog;
  if (ph?.__loaded) ph.register({ hero_variant: variant });
  // keep the same variant on later visits, only with consent (no cookie before "Accept all")
  if (document.cookie.split("; ").includes("consent=all") && !document.cookie.includes("lp_hero=")) document.cookie = `lp_hero=${variant}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
}
