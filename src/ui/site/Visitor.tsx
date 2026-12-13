"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { VIEW_COOKIE } from "@/ui/site/view";

// Browser side of the personalised site (src/server/visitor.ts decides what may be kept under the visitor's consent).

export const consentAll = () => typeof document !== "undefined" && document.cookie.split("; ").includes("consent=all");

export async function sendSignals(body: Record<string, unknown>): Promise<{ changed?: boolean; recognized?: boolean }> {
  const r = await fetch("/api/v1/visitor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return r?.ok ? r.json() : {};
}

const sourceOf = (u: URLSearchParams) => {
  const utm = [u.get("utm_source"), u.get("utm_campaign")].filter(Boolean).join("/");
  if (utm) return utm.slice(0, 60);
  if (u.get("from")) return `from:${u.get("from")!.slice(0, 50)}`;
  try {
    const ref = document.referrer && new URL(document.referrer).hostname;
    return ref && ref !== location.hostname ? `ref:${ref.replace(/^www\./, "")}` : null;
  } catch {
    return null;
  }
};

/** Sends this page view's signals: always for an email link (?k=), otherwise only after "accept all". */
export function VisitorCapture({ locale }: { locale: string }) {
  const path = usePathname();
  const router = useRouter();
  const sentFor = useRef<string | null>(null);
  useEffect(() => {
    const send = async () => {
      const u = new URLSearchParams(location.search);
      const k = u.get("k");
      if (!k && !consentAll()) return;
      const res = await sendSignals({ k, search: u.get("q") ?? u.get("utm_term"), source: sourceOf(u), path, locale });
      if (res.changed) router.refresh();
    };
    if (sentFor.current !== path) {
      sentFor.current = path;
      void send();
    }
    const again = () => void send();
    window.addEventListener("lp:consent", again);
    return () => window.removeEventListener("lp:consent", again);
  }, [path, locale, router]);
  return null;
}

/** "Forget me": deletes the visitor's row and cookies, then shows the general site. */
export function ForgetMe({ label }: { label: string }) {
  return (
    <button type="button" className="linkish" onClick={async () => { await fetch("/api/v1/visitor", { method: "DELETE" }).catch(() => null); location.href = location.pathname; }}>
      {label}
    </button>
  );
}

/** The corner assistant's first line for a known visitor: a small bubble above the button that opens the chat. */
export function ChatNudge({ text }: { text: string }) {
  return (
    <button type="button" className="lp-nudge" onClick={() => window.dispatchEvent(new Event("lp:open-chat"))}>
      ✦ {text}
    </button>
  );
}

/**
 * Switch between the visitor's personalised home and the general mother site (Javad 2026-12-13). The choice is kept in a
 * cookie, so it lasts across pages until the visitor switches back; industry hubs stay personalised either way.
 */
export function ViewSwitch({ label, to, home }: { label: string; to: "general" | "mine"; home: string }) {
  return (
    <button type="button" className="linkish opt-view" onClick={() => {
      document.cookie = to === "general" ? `${VIEW_COOKIE}=general; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax` : `${VIEW_COOKIE}=; path=/; max-age=0; samesite=lax`;
      location.href = home;
    }}>
      {label} →
    </button>
  );
}
