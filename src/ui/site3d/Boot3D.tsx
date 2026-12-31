"use client";

import { useEffect } from "react";

/** The 3D scripts run once per page load. Reached through in-app navigation, or left that way, the page loads fresh. */
export function Boot3D() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>("[data-p3d]");
    if (el && !el.dataset.ran) window.location.reload();
    return () => {
      if (!document.querySelector("[data-p3d]")) window.location.assign(window.location.href);
    };
  }, []);
  return null;
}
