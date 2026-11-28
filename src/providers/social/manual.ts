import type { SocialPublisher } from "./index";

/*
 * Free, legal default: LinkedIn's personal-profile posting API needs an approved developer app and a token that
 * expires every 60 days, and posting tools charge for it. So the post is handed over: the link opens LinkedIn's
 * composer with the text already written; the founder presses Post. YouTube scripts are recorded by a person.
 * LinkedIn's feed composer posts as the founder's personal profile, so the link carries the personal version; the company-page
 * version is pasted into the page's own composer (MEDIA.linkedinPageComposer), shown next to it on the phone.
 */
const LINKEDIN_SHARE = "https://www.linkedin.com/feed/?shareActive=true&text=";

export function manualPublisher(): SocialPublisher {
  return {
    provider: "manual",
    async publish(p) {
      if (p.channel !== "linkedin") return { mode: "handed", shareUrl: null };
      const body = p.personalText || p.text;
      const text = p.link ? `${body}\n\n👉 ${p.link}` : body;
      return { mode: "handed", shareUrl: LINKEDIN_SHARE + encodeURIComponent(text) };
    },
  };
}
