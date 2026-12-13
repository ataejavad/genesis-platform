import type { MediaTheme } from "@/config/media";
import { futureCopy, futureImage, type FutureAxis } from "@/config/future";
import { insightMedia, mediaFor, type InsightKind } from "@/config/site-media";
import { siteHref } from "@/config/site-structure";
import type { SiteCopy } from "@/config/site-copy";
import { excerpt, fmtDate, type Insight } from "@/ui/site/Insights";

/** Turns posts, published pages and industry hubs into Insights cards, so every page shows them the same way. */

type Post = { id: string; title: string; body: string; lang: string; theme: MediaTheme | string; imageUrl: string | null; sourceTitle: string | null; publishedAt: Date | null };
type Page = { slug: string; type: string; title: string; summary: string | null; publishedAt: Date | null };
type Hub = { industry: string; country: string; label: string };

const THEME_KIND: Record<string, InsightKind> = { news: "news", pain: "pain", build: "build", solution: "solution" };
export const postKind = (theme: string): InsightKind => THEME_KIND[theme] ?? "news";

/** The text of a post without its title line (posts repeat the title at the top of the body). */
export const postRest = (p: { title: string; body: string }) => (p.body.startsWith(p.title) ? p.body.slice(p.title.length).trim() : p.body);

export function postInsight(p: Post, locale: string, c: SiteCopy): Insight & { at: number } {
  const kind = postKind(p.theme);
  return {
    key: `p-${p.id}`,
    href: `/${locale}/media/${p.id}`,
    media: insightMedia(kind, p.imageUrl, p.title),
    kind: c.media.kinds[kind],
    meta: [p.sourceTitle, fmtDate(p.publishedAt, locale)].filter(Boolean).join(" · "),
    title: p.title,
    excerpt: excerpt(postRest(p)),
    cta: c.media.read,
    lang: p.lang,
    at: p.publishedAt?.getTime() ?? 0,
  };
}

export function pageInsight(p: Page, locale: string, c: SiteCopy): Insight & { at: number } {
  return {
    key: `c-${p.slug}`,
    href: `/${locale}/${p.slug}`,
    media: insightMedia("guide"),
    kind: c.media.kinds.guide,
    meta: fmtDate(p.publishedAt, locale),
    title: p.title,
    excerpt: p.summary ? excerpt(p.summary) : undefined,
    cta: c.media.read,
    at: p.publishedAt?.getTime() ?? 0,
  };
}

/** A live industry hub as a card that opens its news section; the picture is the hub's own industry cover. */
export function hubInsight(h: Hub, locale: string, c: SiteCopy): Insight {
  return {
    key: `h-${h.industry}-${h.country}`,
    href: `${siteHref(locale, h)}#news`,
    media: mediaFor("industry.cover", h.industry),
    kind: c.media.kinds.hub,
    title: h.label,
    excerpt: c.media.hubCard,
    cta: c.media.read,
  };
}

/** One news item of a hub (source + our take), linking to the source. Pictures alternate between the hub's industry cover
 * and the news illustration, so a row of news never repeats one picture; we never copy the source's own images. */
export function newsInsight(n: { url: string; publisher: string; date: string; title: string; takeaway: string }, industry: string | undefined, locale: string, c: SiteCopy, takeLabel: string, index = 0): Insight {
  return {
    key: `n-${n.url}`,
    href: n.url,
    external: true,
    media: industry && index % 2 === 0 ? mediaFor("industry.cover", industry) : insightMedia("news"),
    kind: n.publisher,
    meta: fmtDate(n.date, locale),
    title: n.title,
    take: n.takeaway ? { label: takeLabel, text: n.takeaway } : undefined,
    cta: c.media.readSource,
  };
}

/** A future-research piece as a card: its research area's picture and name, reading time, the summary. */
export function futureInsight(f: { slug: string; title: string; summary: string | null; publishedAt: Date | null; minutes: number; doc: { axis: FutureAxis } }, locale: string, c: SiteCopy): Insight & { at: number } {
  const fc = futureCopy(locale);
  const axis = fc.axes.items[f.doc.axis];
  // Persian pages show Persian digits (texts are stored with Western digits for the translation figure check)
  const fa = (x: string) => (locale.startsWith("fa") ? x.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : x);
  return {
    key: `f-${f.slug}`,
    href: `/${locale}/media/future/${f.slug}`,
    media: { ...insightMedia("future"), src: futureImage(f.doc.axis), alt: { en: axis.alt, fa: axis.alt } },
    kind: `${c.media.kinds.future} · ${axis.name}`,
    meta: [fmtDate(f.publishedAt, locale), fa(fc.article.minutes.replace("{n}", String(f.minutes)))].filter(Boolean).join(" · "),
    title: fa(f.title),
    excerpt: f.summary ? fa(excerpt(f.summary)) : undefined,
    cta: c.media.read,
    at: f.publishedAt?.getTime() ?? 0,
  };
}
