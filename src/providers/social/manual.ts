import type { PublishResult, SocialPost } from "./index";

/*
 * The by-hand way (free, always works): the link opens LinkedIn's composer with the founder's text already written;
 * he presses Post. Other channels (company page, Facebook, Instagram when not connected) get their text on the phone
 * with a link to their composer (src/config/social.ts). YouTube scripts are recorded by a person.
 */
const LINKEDIN_SHARE = "https://www.linkedin.com/feed/?shareActive=true&text=";

export function manualHandOver(p: SocialPost): PublishResult {
  if (p.channel !== "linkedin") return { mode: "handed", shareUrl: null };
  const body = p.personalText || p.text;
  const text = p.link ? `${body}\n\n👉 ${p.link}` : body;
  return { mode: "handed", shareUrl: LINKEDIN_SHARE + encodeURIComponent(text) };
}
