/*
 * Legend Partner brand (brand book, Javad approved 2026-11-24). Single source for the colours, fonts and voice that
 * the site, the post images and the writing agents (media writer, solutions radar) follow. The full book with the
 * reasons lives in the project's Claude Doc "Legend Partner Brand Book"; logo files are in public/brand/.
 */

export const BRAND = {
  name: "Legend Partner",
  // Company slogan, chosen by Javad 2026-12-16 after 10 rounds; the descriptor always goes with it (SLOGAN below)
  tagline: "Don't worry. Call your Legend Partner.",
  positioning: "Your partner for growing and running your company.",
  // where customers write to us (help line in every email footer); the company profile email wins when set
  contactEmail: "team@legendpartner.com",
  symbol: { name: "Pact 2", files: { color: "/brand/symbol.svg", reversed: "/brand/symbol-reversed.svg", appIcon: "/brand/app-icon.svg" } },
  colors: {
    ink: "#111318",
    orange: "#FF5A1F", // big numbers, symbol, the one key action; ink text on it (white fails WCAG)
    orangeDeep: "#C93C0A", // white-text buttons and links on light backgrounds (5.1)
    paper: "#F4F2EE",
    stone: "#8A8F98", // secondary text on ink only
    stoneDark: "#5E636C", // secondary text on light (5.4)
    accents: { smes: "#FFC531", platform: "#4C8DFF", media: "#1F3D33" },
  },
  fonts: { headline: "Archivo", body: "Inter", persianArabic: "Vazirmatn" },
} as const;

/**
 * The company slogan per language (Javad 2026-12-16). Rules: always shown with its descriptor line, which says what we
 * do; used as an endline (site footer band, email sign-off, end of posts and videos), never as a lockup under the logo
 * (the name would repeat). "Legend Partner" stays in English in every language. "Call" opens a real way to reach us.
 */
export const SLOGAN: Record<string, { line: string; descriptor: string }> = {
  en: { line: "Don't worry. Call your Legend Partner.", descriptor: "Your partner for growing and running your company." },
  it: { line: "Non preoccupatevi. Chiamate il vostro Legend Partner.", descriptor: "Il vostro partner per far crescere e gestire l'azienda." },
  de: { line: "Keine Sorge. Rufen Sie Ihren Legend Partner an.", descriptor: "Ihr Partner für Wachstum und reibungslose Abläufe im Unternehmen." },
  fa: { line: "نگران نباشید، به لجند پارتنرتان زنگ بزنید.", descriptor: "شریک شما برای رشد و اداره‌ی شرکت." },
};
export const sloganFor = (locale: string) => SLOGAN[locale.slice(0, 2)] ?? SLOGAN.en;

/** Voice rules every customer-facing text follows (pasted into the writing agents' instructions). */
export const BRAND_VOICE = `Brand voice of ${BRAND.name} (from our brand book):
- We talk like the person a business owner calls when something breaks: direct, short, numbers first, on the owner's side.
- Company channels speak as "we" (${BRAND.name}), never as one person.
- Sell results, never tools: say hours saved, euros, jobs won. Never write "AI", "AI agent", "tokens", "LLM" or software names as the product.
- Hook in the first line, under 12 words. Sentences under 20 words, short paragraphs, one clear next step per piece.
- A real number wherever we have one; never invent a number.
- Never: "revolutionary", "game-changer", "disrupt", "synergy", emoji walls, several exclamation marks.
- Each language is written natively, never as a literal translation.
- Company slogan: "${BRAND.tagline}" Use it only as the closing line of a post, newsletter or video, never in the hook, and never change its words.`;
