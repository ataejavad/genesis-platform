"use client";

import { useEffect } from "react";
import type { AnalyticsConfig } from "@/providers/analytics";

type Ph = { init: (key: string, opts: Record<string, unknown>) => void; opt_in_capturing: () => void; opt_out_capturing: () => void; __loaded?: boolean };
type W = Window & { posthog?: Ph };

function consent() {
  try {
    return localStorage.getItem("consent");
  } catch {
    return null;
  }
}

/** Loads the analytics library only after "Accept all"; stops capturing when consent is withdrawn. */
export function Analytics({ cfg }: { cfg: AnalyticsConfig | null }) {
  useEffect(() => {
    if (!cfg) return;
    const w = window as W;
    const apply = () => {
      const ok = consent() === "all";
      if (!ok) {
        w.posthog?.__loaded && w.posthog.opt_out_capturing();
        return;
      }
      if (w.posthog?.__loaded) return w.posthog.opt_in_capturing();
      if (document.getElementById("lp-analytics")) return;
      const s = document.createElement("script");
      s.id = "lp-analytics";
      s.async = true;
      s.crossOrigin = "anonymous";
      s.src = cfg.script;
      s.onload = () => {
        w.posthog?.init(cfg.key, { api_host: cfg.host, person_profiles: "identified_only", capture_pageview: "history_change", respect_dnt: true });
        if (w.posthog) w.posthog.__loaded = true;
      };
      document.head.appendChild(s);
    };
    apply();
    window.addEventListener("lp:consent", apply);
    return () => window.removeEventListener("lp:consent", apply);
  }, [cfg]);
  return null;
}
