/*
 * Image and short-video slots of the public site template (Javad 2026-12-10, design audit thread): every page of the
 * template has fixed places for a picture or a short video that explains our message, the same on the mother site and on
 * every industry × country site. Only the file changes.
 *
 * Who fills a slot, first match wins:
 *   1. the approved industry-site page (hub research `media`, Postgres): per industry × country, through the draft → approval flow
 *   2. this file, per industry (`INDUSTRY_MEDIA`)
 *   3. this file, the template default (brand-made illustrations in /public/media/site)
 * A video slot without its own file shows its poster as a still picture. Never stock photos of fake customers or fake numbers.
 */
import type { L } from "@/mock/site";

export type MediaKind = "image" | "video";
/** A picture or short video. `src` is a path under /public or an https URL; a video needs a poster and should have captions. */
export type Media = {
  kind: MediaKind;
  src: string;
  /** video only: still shown before play, and alone when there is no video file yet */
  poster?: string;
  /** video only: WebVTT captions (accessibility; muted autoplay is never used) */
  captions?: string;
  width: number;
  height: number;
  alt: L;
  caption?: L;
};

export type MediaSlot = "home.how" | "persona.how" | "industry.cover" | "industry.story";

const HOW: Media = {
  kind: "image",
  src: "/media/site/how-it-works.svg",
  width: 1600,
  height: 900,
  alt: {
    en: "Your company file, the work your Persona does for you, and the monthly result report",
    it: "Il fascicolo della tua azienda, il lavoro che la tua Persona fa per te e il report mensile dei risultati",
    de: "Ihre Firmenakte, die Arbeit, die Ihre Persona für Sie erledigt, und der monatliche Ergebnisbericht",
    fa: "پرونده‌ی شرکت شما، کارهایی که پرسونا برایتان انجام می‌دهد و گزارش ماهانه‌ی نتیجه",
  },
};

const cover = (file: string, alt: L): Media => ({ kind: "image", src: `/media/site/${file}`, width: 1200, height: 600, alt });

/** Template defaults: every page of the template shows these until something more specific exists. */
export const DEFAULT_MEDIA: Record<MediaSlot, Media> = {
  "home.how": HOW,
  "persona.how": HOW,
  "industry.cover": cover("cover-generic.svg", { en: "Legend Partner symbol", it: "Simbolo Legend Partner", de: "Legend-Partner-Symbol", fa: "نماد لجند پارتنر" }),
  "industry.story": HOW,
};

/** Per-industry pictures (same style, one scene per trade); the cover also illustrates the industry site's story. */
const scene = (m: Media): Partial<Record<MediaSlot, Media>> => ({ "industry.cover": m, "industry.story": m });
export const INDUSTRY_MEDIA: Record<string, Partial<Record<MediaSlot, Media>>> = {
  installers: scene(
    cover("cover-installers.svg", {
      en: "Pipes, a heat pump and electrical work: the installer's trade",
      it: "Tubi, una pompa di calore e impianti elettrici: il mestiere dell'installatore",
      de: "Rohre, eine Wärmepumpe und Elektrik: das Installateurhandwerk",
      fa: "لوله، پمپ حرارتی و برق: حرفه‌ی تأسیسات",
    }),
  ),
  metal: scene(
    cover("cover-metal.svg", {
      en: "A metal sheet with its laser cut path and a gear: metalwork",
      it: "Una lamiera con il percorso di taglio laser e un ingranaggio: la carpenteria metallica",
      de: "Ein Blech mit Laserschnittbahn und ein Zahnrad: Metallbau",
      fa: "ورق فلزی با مسیر برش لیزر و چرخ‌دنده: صنعت فلز",
    }),
  ),
  glass: scene(
    cover("cover-glass.svg", {
      en: "A window frame with glass reflections: glass and windows",
      it: "Un telaio di finestra con riflessi sul vetro: vetro e serramenti",
      de: "Ein Fensterrahmen mit Glasreflexen: Glas und Fenster",
      fa: "قاب پنجره با بازتاب شیشه: شیشه و پنجره",
    }),
  ),
};

/** Insights cards (Javad 2026-12-11): every item is a card with a picture. A post's own image wins; otherwise one brand-made
 * illustration per kind of item (same style as the industry covers), never stock photos or third-party images. */
export type InsightKind = "news" | "pain" | "build" | "solution" | "guide" | "future";
const ins = (kind: InsightKind, alt: L): Media => ({ kind: "image", src: `/media/site/insight-${kind}.svg`, width: 1200, height: 600, alt });
export const INSIGHT_MEDIA: Record<InsightKind, Media> = {
  news: ins("news", { en: "A news page with its source and our take highlighted", it: "Una pagina di notizie con la fonte e la nostra lettura evidenziata", de: "Eine Nachrichtenseite mit Quelle und hervorgehobener Einordnung", fa: "صفحه‌ی خبر با منبع و برداشت ما که برجسته شده" }),
  pain: ins("pain", { en: "A work process taken apart, one weak step under the magnifier", it: "Un processo di lavoro smontato, un passaggio debole sotto la lente", de: "Ein Arbeitsablauf zerlegt, ein schwacher Schritt unter der Lupe", fa: "یک فرایند کاری که باز شده و گام ضعیفش زیر ذره‌بین است" }),
  build: ins("build", { en: "Steps being built block by block", it: "Gradini costruiti blocco dopo blocco", de: "Stufen, Block für Block gebaut", fa: "پله‌هایی که بلوک به بلوک ساخته می‌شوند" }),
  solution: ins("solution", { en: "A problem matched to a solution", it: "Un problema abbinato a una soluzione", de: "Ein Problem, passend zu einer Lösung", fa: "مسئله‌ای که به راه‌حلش وصل شده" }),
  // future research (2026-12-13): each piece shows its research area's picture (futureImage); this one is the default
  future: { kind: "image", src: "/media/site/future-business.svg", width: 1200, height: 600, alt: { en: "A line of business rising towards 2030", it: "Una linea di business che sale verso il 2030", de: "Eine Geschäftslinie, die Richtung 2030 steigt", fa: "خط کسب‌وکار که به سوی ۲۰۳۰ بالا می‌رود" } },
  guide: ins("guide", { en: "A guide with numbered steps", it: "Una guida con passaggi numerati", de: "Ein Leitfaden mit nummerierten Schritten", fa: "راهنمایی با گام‌های شماره‌دار" }),
};

/** The picture of one Insights card: the item's own image (any https URL or /public path), else its kind's illustration. */
export function insightMedia(kind: InsightKind, image?: string | null, alt?: string): Media {
  const base = INSIGHT_MEDIA[kind];
  return image ? { ...base, src: image, alt: alt ? { en: alt, fa: alt } : base.alt } : base;
}

/** The approved industry-site page's own media (hub research `media`), keyed by slot; its text is already in the page's language. */
export function approvedMedia(list?: { slot: MediaSlot; kind: MediaKind; src: string; poster?: string; captions?: string; width: number; height: number; alt: string; caption?: string }[]) {
  const out: Partial<Record<MediaSlot, Media>> = {};
  for (const m of list ?? []) out[m.slot] = { ...m, alt: { en: m.alt, fa: m.alt }, caption: m.caption ? { en: m.caption, fa: m.caption } : undefined };
  return out;
}

/** The media for one slot: the approved page's own file first, then the industry's, then the template default. */
export function mediaFor(slot: MediaSlot, industry?: string, approved?: Partial<Record<MediaSlot, Media>>): Media {
  return approved?.[slot] ?? (industry ? INDUSTRY_MEDIA[industry]?.[slot] : undefined) ?? DEFAULT_MEDIA[slot];
}

/**
 * The fixed contact shown under the hero (trust). Name and photo stay empty until Javad gives them;
 * then the card shows the person instead of the symbol. Set SITE_CONTACT_NAME / SITE_CONTACT_PHOTO, no code change.
 */
export const siteContact = () => ({
  name: process.env.SITE_CONTACT_NAME?.trim() || null,
  photo: process.env.SITE_CONTACT_PHOTO?.trim() || null,
  // "Talk to a person" in the hero: a phone line and/or WhatsApp number (digits, with country code). Empty = the button
  // opens the corner assistant, which can book a call back.
  phone: process.env.SITE_CONTACT_PHONE?.trim() || null,
  whatsapp: process.env.SITE_CONTACT_WHATSAPP?.replace(/\D/g, "") || null,
});
