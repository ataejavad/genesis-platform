/*
 * Social channels (Javad 2026-12-01: "post everything yourself on every social network, LinkedIn, Facebook, Instagram, TikTok
 * and whatever we add later, adapted to each"). One approved post goes out on every channel listed here.
 *
 * Adding a network = one adapter file in src/providers/social/ + one entry here. Nothing in the media engine changes.
 *   network  : which adapter posts it (src/providers/social/index.ts#NETWORKS)
 *   voice    : company = the page text ("we"); personal = Javad's founder-voice text ("I")
 *   link     : inline = the link at the end of the text; field = the network shows a link preview; bio = links are not
 *              clickable there, the caption says "link in bio"
 *   image    : required = the network takes no post without a picture (we draw one: /api/media/<id>/image)
 *   whenOff  : what happens while the account is not connected in Cockpit › Media › Accounts:
 *              hand = Javad gets the text on the phone to post by hand (the old one-tap way); skip = nothing goes there
 *   state    : planned = adapter not written yet (shown in the cockpit with the reason)
 */

export type SocialTarget = "linkedin-personal" | "linkedin-page" | "facebook-page" | "instagram" | "tiktok";
export type SocialNetwork = "linkedin" | "meta" | "tiktok";

export type ChannelDef = {
  target: SocialTarget;
  network: SocialNetwork;
  label: string;
  /** Persian label for the phone */
  labelFa: string;
  voice: "company" | "personal";
  link: "inline" | "field" | "bio";
  /** the network's caption limit; longer text is cut at a paragraph and keeps the link */
  maxChars: number;
  /** hashtags added at the end (Instagram finds posts by them) */
  hashtags?: string[];
  image: "optional" | "required";
  whenOff: "hand" | "skip";
  /** where Javad posts by hand (hand-over and the cockpit) */
  composer: string;
  state: "ready" | "planned";
  /** why it is planned, or what to know */
  note?: string;
};

/** our accounts (created 2026-11-24, memory social-channels) */
export const SOCIAL_IDS = {
  linkedinOrg: "147026950",
  facebookPage: "61596555015591",
  /** Meta Business Suite asset of the Facebook page (its composer posts to Facebook and Instagram) */
  businessSuiteAsset: "1437459676120783",
};

const businessComposer = `https://business.facebook.com/latest/composer?asset_id=${SOCIAL_IDS.businessSuiteAsset}`;

export const SOCIAL_CHANNELS: ChannelDef[] = [
  {
    target: "linkedin-personal",
    network: "linkedin",
    label: "LinkedIn · your profile",
    labelFa: "لینکدین (پروفایل خودت)",
    voice: "personal",
    link: "inline",
    maxChars: 3000,
    image: "optional",
    whenOff: "hand",
    composer: "https://www.linkedin.com/feed/?shareActive=true",
    state: "ready",
    note: "LinkedIn app with the product \"Share on LinkedIn\" (free, instant). LinkedIn asks to reconnect every 60 days; ops-watch reminds a week before.",
  },
  {
    target: "linkedin-page",
    network: "linkedin",
    label: "LinkedIn · company page",
    labelFa: "لینکدین (صفحه شرکت)",
    voice: "company",
    link: "inline",
    maxChars: 3000,
    image: "optional",
    whenOff: "hand",
    composer: "https://www.linkedin.com/company/legendpartner/admin/page-posts/published/?share=true",
    state: "ready",
    note: "Needs LinkedIn's Community Management API, which LinkedIn gives only to registered companies (business email, legal name, address). Until then the page is posted by hand.",
  },
  {
    target: "facebook-page",
    network: "meta",
    label: "Facebook page",
    labelFa: "صفحه فیسبوک",
    voice: "company",
    link: "field",
    maxChars: 5000,
    image: "optional",
    whenOff: "skip",
    composer: businessComposer,
    state: "ready",
    note: "Meta app (free) with Javad as admin; one sign-in connects the Facebook page and Instagram.",
  },
  {
    target: "instagram",
    network: "meta",
    label: "Instagram",
    labelFa: "اینستاگرام",
    voice: "company",
    link: "bio",
    maxChars: 2200,
    hashtags: ["#smallbusiness", "#automation", "#ai", "#italy", "#digitalization"],
    image: "required",
    whenOff: "skip",
    composer: businessComposer,
    state: "ready",
    note: "Instagram must be a Business account linked to the Facebook page (Business Suite › Settings › Instagram). Connected through the same Meta sign-in.",
  },
  {
    target: "tiktok",
    network: "tiktok",
    label: "TikTok",
    labelFa: "تیک‌تاک",
    voice: "company",
    link: "bio",
    maxChars: 2200,
    image: "required",
    whenOff: "skip",
    composer: "https://www.tiktok.com/tiktokstudio/upload",
    state: "planned",
    note: "TikTok's posting API needs an app audit by TikTok; before it, posts can only be private. TikTok is also a video network and video is off (Javad 2026-11-24). Adapter comes with video.",
  },
];

export const channelOf = (t: string) => SOCIAL_CHANNELS.find((c) => c.target === t);
export const isSocialTarget = (t: string): t is SocialTarget => SOCIAL_CHANNELS.some((c) => c.target === t);
/** LinkedIn tokens live 60 days: remind this many days before */
export const RECONNECT_DAYS = 7;
/** a failed (non-sign-in) post is retried on the next runs this many times before it goes to Javad by hand */
export const PUBLISH_TRIES = 3;
