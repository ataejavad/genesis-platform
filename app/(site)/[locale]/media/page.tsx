import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MEDIA } from "@/config/media";
import { isLocale } from "@/config/locales";
import { copyFor } from "@/config/site-copy";
import type { InsightKind } from "@/config/site-media";
import { getDb } from "@/db";
import { listPublished } from "@/server/content";
import { listIndustrySites } from "@/server/industry-sites";
import { publicMedia } from "@/server/media";
import { InsightGrid } from "@/ui/site/Insights";
import { hubInsight, pageInsight, postInsight, postKind } from "@/ui/site/insight-items";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const c = copyFor(locale);
  return { title: c.media.title, description: c.media.sub };
}

const KINDS: InsightKind[] = ["news", "pain", "build", "solution", "guide"];

// Insights (Javad 2026-12-11): every item is a card with a picture, side by side as a mosaic, the newest twice as large.
// Our LinkedIn posts (kept on our own site too, Javad 2026-11-24) and published guides; below, one card per live industry
// hub that opens its news. Each post has its own page with the full text, the source and the check-up or newsletter.
export default async function Media({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ k?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { k } = await searchParams;
  const c = copyFor(locale);
  const db = getDb();
  const [posts, pages, sites] = await Promise.all([
    publicMedia(db).catch(() => []),
    listPublished(db, locale).catch(() => []),
    listIndustrySites(db, locale).catch(() => []),
  ]);
  const all = [
    ...posts.map((p) => ({ ...postInsight(p, locale, c), k: postKind(p.theme) })),
    ...pages.filter((p) => p.type !== "industry-hub").map((p) => ({ ...pageInsight(p, locale, c), k: "guide" as InsightKind })),
  ].sort((a, b) => b.at - a.at);
  const kinds = KINDS.filter((x) => all.some((i) => i.k === x));
  const filter = kinds.includes(k as InsightKind) ? (k as InsightKind) : null;
  const items = filter ? all.filter((i) => i.k === filter) : all;
  const hubs = sites.filter((x) => x.live).map((h) => hubInsight(h, locale, c));
  return (
    <main className="lp-wrap section" style={{ paddingTop: 48, paddingBottom: 72 }}>
      <h1 className="lp-page-title">{c.media.title}</h1>
      <p className="lead muted" style={{ margin: "0 0 16px", maxWidth: 760 }}>{c.media.sub}</p>
      <div className="row" style={{ marginBottom: 28 }}>
        <a className="lp-btn or sm" href="#newsletter">{c.media.newsletter}</a>
        <a className="lp-btn line sm" href={MEDIA.linkedinPage} rel="noopener">{c.media.follow}</a>
      </div>
      {kinds.length > 1 && (
        <nav className="lp-ins-filter" aria-label={c.media.title}>
          <Link className={filter ? "" : "on"} href={`/${locale}/media`}>{c.media.all}</Link>
          {kinds.map((x) => <Link key={x} className={filter === x ? "on" : ""} href={`/${locale}/media?k=${x}`}>{c.media.kinds[x]}</Link>)}
        </nav>
      )}
      {items.length ? <InsightGrid items={items} locale={locale} feature={!filter} /> : <div className="card muted">{c.media.empty}</div>}
      {hubs.length > 0 && (
        <section style={{ marginTop: 64 }} id="hubs">
          <h2 style={{ fontSize: 26, margin: "0 0 8px" }}>{c.media.hubsTitle}</h2>
          <p className="muted" style={{ margin: "0 0 20px", maxWidth: 760 }}>{c.media.hubsSub}</p>
          <InsightGrid items={hubs} locale={locale} />
        </section>
      )}
    </main>
  );
}
