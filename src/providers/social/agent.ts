import type { SocialPublisher } from "./index";

/*
 * Our own posting agent (Javad 2026-12-15: "you do it from 0 to 100"). Free and terms-safe: Claude, in Javad's own
 * signed-in Chrome, posts each due LinkedIn piece on the company page and on his profile, then reports the two post
 * links back (POST /api/v1/media/:id/posted). Nothing goes to the phone. The agent's steps: agents/linkedin-poster.md.
 * Until it reports the links, the piece waits as "handed" with no share link.
 */
export function agentPublisher(): SocialPublisher {
  return {
    provider: "agent",
    async publish() {
      return { mode: "handed", shareUrl: null };
    },
  };
}
