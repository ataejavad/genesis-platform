import Link from "next/link";
import type { Media } from "@/config/site-media";
import { MediaFrame } from "@/ui/site/Media";

/** One item of the Insights mosaic (Javad 2026-12-11): picture, kind, source and date, title, a short line, the way in. */
export type Insight = {
  key: string;
  href: string;
  /** a link to another site (the news source) opens in a new tab and is not followed */
  external?: boolean;
  media: Media;
  /** kind label shown on the picture, e.g. "News + our take" */
  kind: string;
  /** source and/or date, already formatted */
  meta?: string;
  title: string;
  excerpt?: string;
  /** "For you" line under news items: our take */
  take?: { label: string; text: string };
  /** empty with an empty href: a card without a link (sample items) */
  cta: string;
  lang?: string;
};

/** Same card as the industry cards of the mother site and Explore (`.lp-site`): cover on top, text below. */
export function InsightCard({ item, locale, size = "" }: { item: Insight; locale: string; size?: "" | "feat" | "wide" }) {
  // brand illustrations fill the frame; a post's own picture (often a square with text) is shown whole on the brand ink
  const own = !item.media.src.startsWith("/media/site/");
  const body = (
    <>
      <div className="cover">
        <MediaFrame media={item.media} locale={locale} className={own ? "fit" : ""} />
        <span className="ins-kind">{item.kind}</span>
      </div>
      <div className="body">
        {item.meta && <div className="meta">{item.meta}</div>}
        <h3>{item.title}</h3>
        {item.excerpt && <p className="ins-ex">{item.excerpt}</p>}
        {item.take && <div className="ins-take"><b>{item.take.label}</b>{item.take.text}</div>}
        {item.href && item.cta && <span className="go">{item.cta} {item.external ? "↗" : "→"}</span>}
      </div>
    </>
  );
  // an English post on the Persian site still reads left to right
  const dir = item.lang && !item.lang.startsWith("fa") && locale.startsWith("fa") ? "ltr" : undefined;
  const cls = `lp-site ins${size ? ` ${size}` : ""}`;
  if (!item.href) return <div className={`${cls} open`} lang={item.lang} dir={dir}>{body}</div>;
  return item.external
    ? <a className={cls} href={item.href} target="_blank" rel="noopener nofollow" lang={item.lang} dir={dir}>{body}</a>
    : <Link className={cls} href={item.href} lang={item.lang} dir={dir}>{body}</Link>;
}

/**
 * Mosaic sizes so every row of three is full: the newest card 2×2 when `feature` is set, then rows of three; a short last
 * row gets one wide card (picture beside the text) and a row of one is avoided by splitting the last four into 2 + 2.
 */
export function mosaicSizes(n: number, feature: boolean): ("" | "feat" | "wide")[] {
  const feat = feature && n >= 3 && n !== 4;
  const sizes: ("" | "feat" | "wide")[] = Array.from({ length: n }, (_, i) => (feat && i === 0 ? "feat" : ""));
  const rest = n - (feat ? 3 : 0);
  if (rest % 3 === 2) sizes[n - 1] = "wide";
  if (rest % 3 === 1 && rest >= 4) { sizes[n - 4] = "wide"; sizes[n - 1] = "wide"; }
  return sizes;
}

/** The mosaic: three columns (see `mosaicSizes`); two columns on tablets, one on phones. */
export function InsightGrid({ items, locale, feature = false }: { items: Insight[]; locale: string; feature?: boolean }) {
  const sizes = mosaicSizes(items.length, feature);
  return (
    <div className="lp-ins">
      {items.map((it, i) => <InsightCard key={it.key} item={it} locale={locale} size={sizes[i]} />)}
    </div>
  );
}

/** First ~180 characters of a text, cut at a word, without links. */
export function excerpt(text: string, max = 180) {
  const t = text.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 30))}…`;
}

export const fmtDate = (d: Date | string | null | undefined, locale: string) => {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00Z` : d) : d;
  return Number.isNaN(date.getTime()) ? String(d) : date.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};
