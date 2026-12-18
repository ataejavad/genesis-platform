"use client";

import { TALK_KEY } from "./Conversation";

/**
 * Opens the corner chat on "talk to a person" with what the visitor asked for (consulting offers, 2026-12-18):
 * the chat asks for an email + consent, then a lead with these tags and a Telegram alert follow (site_chat.human).
 */
export function TalkCta({ label, needs, className = "lp-btn or" }: { label: string; needs: string[]; className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        sessionStorage.setItem(TALK_KEY, JSON.stringify({ label, needs }));
        window.dispatchEvent(new Event("lp:open-chat"));
        window.dispatchEvent(new Event("lp:talk"));
      }}
    >
      {label} →
    </button>
  );
}
