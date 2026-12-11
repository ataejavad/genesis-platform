import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/config/locales";
import { copyFor } from "@/config/site-copy";
import { getDb } from "@/db";
import { publicMedia, publicMediaPost } from "@/server/media";
import { MediaFrame } from "@/ui/site/Media";
import { InsightGrid, excerpt, fmtDate } from "@/ui/site/Insights";
import { postInsight, postKind, postRest } from "@/ui/site/insight-items";
import { insightMedia } from "@/config/site-media";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const p = await publicMediaPost(getDb(), id).catch(() => null);
  if (!p) return { title: copyFor(locale).media.title };
  return { title: p.title, description: excerpt(postRest(p), 160), openGraph: p.imageUrl ? { images: [p.imageUrl] } : undefined };
}

const URL_RE = /(https?:\/\/[^\s]+)/g;
function Text({ text }: { text: string }) {
  return (
    <p style={{ whiteSpace: "pre-line", margin: 0, lineHeight: 1.7, fontSize: 17 }}>
      {text.split(URL_RE).map((part, i) => (i % 2 ? <a key={i} href={part} rel="noopener" style={{ wordBreak: "break-all" }}>{part.replace(/^https?:\/\//, "").replace(/\?.*$/, "")}</a> : part))}
    </p>
  );
}

// One Insights post on its own page: picture, full text, source, and the way on (check-up or newsletter), then more cards.
export default async function MediaPost({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const c = copyFor(locale);
  const db = getDb();
  const p = await publicMediaPost(db, id).catch(() => null);
  if (!p) notFound();
  const kind = postKind(p.theme);
  const more = (await publicMedia(db, new Date(), 7).catch(() => [])).filter((x) => x.id !== p.id).slice(0, 3).map((x) => postInsight(x, locale, c));
  return (
    <main className="lp-wrap section" style={{ paddingTop: 40, paddingBottom: 72 }}>
      <article className="lp-article" lang={p.lang} dir={locale.startsWith("fa") && !p.lang.startsWith("fa") ? "ltr" : undefined} style={{ margin: "0 auto" }}>
        <p className="small" style={{ margin: "0 0 18px" }}><Link href={`/${locale}/media`}>← {c.media.back}</Link></p>
        <span className="lp-eyebrow">{c.media.kinds[kind]}</span>
        <h1 style={{ fontSize: 34, lineHeight: 1.15, margin: "0 0 10px" }}>{p.title}</h1>
        <div className="muted small" style={{ marginBottom: 22 }}>{fmtDate(p.publishedAt, locale)}</div>
        <MediaFrame media={insightMedia(kind, p.imageUrl, p.title)} locale={locale} priority />
        <div style={{ marginTop: 26 }}><Text text={postRest(p)} /></div>
        {p.sourceUrl && <p className="small muted" style={{ marginTop: 18 }}>{c.media.source}: <a href={p.sourceUrl} rel="noopener nofollow" target="_blank">{p.sourceTitle ?? p.sourceUrl}</a></p>}
        <div className="row" style={{ marginTop: 22 }}>
          {p.cta === "checkup"
            ? <Link className="lp-btn or" href={`/${locale}/checkup?from=media-${p.id.slice(0, 8)}${p.industry ? `&industry=${p.industry}` : ""}`}>{c.media.checkup} →</Link>
            : <a className="lp-btn or" href="#newsletter">{c.media.newsletter}</a>}
        </div>
      </article>
      {more.length > 0 && (
        <section style={{ marginTop: 72 }}>
          <h2 style={{ fontSize: 26, margin: "0 0 20px" }}>{c.media.more}</h2>
          <InsightGrid items={more} locale={locale} />
        </section>
      )}
    </main>
  );
}
