import type { SocialPublisher } from "./index";

/*
 * Free, legal default: LinkedIn's posting API needs an approved developer app and a token that expires every 60 days,
 * and posting tools charge for it. So the post is handed over to the founder: the phone gets the text as a tap-to-copy
 * block and a link that opens the company page's own composer; he pastes, adds the image and presses Post.
 * (2026-12-15: LinkedIn no longer fills the composer from the old ?shareActive=true&text= link; it opens empty, which
 * is why approved posts stopped reaching LinkedIn. The link now opens the page composer and the text comes by copy.)
 * YouTube scripts are recorded by a person.
 */
import { MEDIA } from "@/config/media";

export function manualPublisher(): SocialPublisher {
  return {
    provider: "manual",
    async publish(p) {
      if (p.channel !== "linkedin") return { mode: "handed", shareUrl: null };
      return { mode: "handed", shareUrl: MEDIA.linkedinPageComposer };
    },
  };
}
