/*
 * Media engine plan (doc 11 §5–§7, Javad "turn it on" 2026-11-21). The newsletter is the hub we own; LinkedIn posts feed it
 * (Javad 2026-11-24: English only, no video for now to save model cost; images + text). Every piece links to the newsletter or
 * the free check-up. Javad 2026-11-28: every LinkedIn post goes out on BOTH the company page ("we") and his personal profile
 * (first-person founder voice), and its first two lines name a concrete customer problem (lesson below).
 * Change the week's mix here; the agent, the schedule and the cockpit read it.
 */

export type MediaTheme = "news" | "pain" | "build" | "solution";
export type MediaChannel = "linkedin" | "youtube" | "newsletter";
export type Cta = "newsletter" | "checkup";

/** Rome time; weekday 1 = Monday … 7 = Sunday */
export type Slot = { weekday: number; at: string };

export const MEDIA = {
  /** our LinkedIn company page (created 2026-11-24); the site's media page links to it */
  linkedinPage: "https://www.linkedin.com/company/legendpartner",
  /** where Javad posts as the page: LinkedIn opens the page's own composer (the feed composer posts as his profile) */
  linkedinPageComposer: "https://www.linkedin.com/company/147026950/admin/page-posts/published/?share=true",
  /** LinkedIn's composer for Javad's own profile (opens empty: LinkedIn stopped filling it from a link in 2026) */
  linkedinProfileComposer: "https://www.linkedin.com/feed/?shareActive=true",
  /** 3–5 posts a week, each on the company page AND Javad's profile (doc 11 §5), English only (Javad 2026-11-24 / 11-28) */
  linkedin: [
    { theme: "news", lang: "en", cta: "checkup", slot: { weekday: 2, at: "08:30" } },
    { theme: "pain", lang: "en", cta: "newsletter", slot: { weekday: 3, at: "12:30" } },
    { theme: "build", lang: "en", cta: "newsletter", slot: { weekday: 4, at: "08:30" } },
    { theme: "news", lang: "en", cta: "checkup", slot: { weekday: 5, at: "08:30" } },
  ] as { theme: MediaTheme; lang: string; cta: Cta; slot: Slot }[],
  /** short video scripts; OFF for now (Javad 2026-11-24: no video, saves model cost). Add an entry to switch back on. */
  youtube: [] as { theme: MediaTheme; lang: string; cta: Cta; slot: Slot }[],
  /** the weekly newsletter issue per language; subscribers get the issue in their language, English otherwise */
  newsletter: { langs: ["en"], slot: { weekday: 4, at: "09:00" } as Slot },
  /** never two LinkedIn posts closer than this (an approval after its slot moves to the next free time) */
  minGapHours: 20,
  /** a daily post (media.today) or one Javad asked for keeps only this far from other posts */
  dailyGapHours: 4,
  /** goal in 6 months (doc 11 §7 stage 1) */
  goals: { subscribers: 500, checkupsPerMonth: 5, openRate: 40, by: "2027-05-21" },
  /** a post handed to Javad and not confirmed as posted after this many hours shows up in ops-watch */
  handedHours: 48,
  /** a handed-over post nobody posted after this many days is stale news: it steps aside so the queue never piles up */
  handedExpireDays: 4,
  /** Javad's switch for posting on LinkedIn (Cockpit › Media). Off = approved posts wait; nothing reaches LinkedIn or the phone.
   *  Off since 2026-12-15 (Javad: "post nothing for now, the content is not consistent yet; I'll tell you when"). */
  linkedinSwitch: "media:linkedin",
  /** drafts not decided after this many hours: ops-watch reminds (the week's posts lose their slot) */
  draftHours: 72,
};

/**
 * Lessons from what we published, fed into every writer prompt and checked on every draft (src/server/media.ts#hookIssues).
 * 2026-11-28: first 4 company-page posts = 75 impressions, 0 reactions, 0 clicks, 0 followers. Why: a page with no followers is
 * shown to almost nobody; the opening lines were headlines, not a problem the reader has. Best post (34) = a concrete Italy market
 * number. LinkedIn cuts the post after about 2 lines (≈210 characters on desktop, less on phones) behind "…see more".
 */
export const MEDIA_LESSONS = [
  "The first two lines (before LinkedIn's '…see more', under 210 characters) open with a concrete problem the reader has: who, what it costs them (a number, € or hours) or what they miss. Never a headline, a greeting or our name.",
  "Every LinkedIn post has two versions: the company page ('we', Legend Partner) and Javad's personal profile ('I', founder voice: what he saw, what he thinks, one honest opinion). Both open with the same problem hook; the personal one is not a copy with 'I' swapped in.",
  "Concrete local numbers beat general statements (best post so far: an Italy insulation market number).",
  "End with one question the reader can answer in a comment; comments in the first hour widen reach more than likes.",
];
/** characters LinkedIn shows before "…see more" (desktop); the hook must fit */
export const HOOK_CHARS = 210;

export const THEME_LABEL: Record<MediaTheme | "digest", string> = {
  news: "industry news + our impact take",
  pain: "sector pain point",
  build: "building the company with agents, in public",
  solution: "new solution from the radar (problem + our take)",
  digest: "weekly newsletter",
};

/** One industry × country first (doc 11 §9.3: narrow beats broad). Env MEDIA_FOCUS="<industry>-<CC>"; unset = the first live site in the catalogue. */
export function mediaFocus(env: Record<string, string | undefined> = process.env) {
  const m = env.MEDIA_FOCUS?.match(/^([a-z0-9-]+)-([A-Za-z]{2})$/);
  return m ? { industry: m[1], country: m[2].toUpperCase() } : null;
}
