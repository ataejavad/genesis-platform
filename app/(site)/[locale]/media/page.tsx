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
import { companyWide, publicMedia } from "@/server/media";
import { InsightGrid } from "@/ui/site/Insights";
import { Page3D } from "@/ui/site3d/Page3D";
import { futureInsight, hubInsight, pageInsight, postInsight, postKind } from "@/ui/site/insight-items";
import { futureCopy } from "@/config/future";
import { listFuture } from "@/server/future";
import "@/ui/site/future.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const c = copyFor(locale);
  return { title: c.media.title, description: c.media.sub };
}

const KINDS: InsightKind[] = ["future", "news", "pain", "build", "solution", "guide"];

// Insights (Javad 2026-12-11): every item is a card with a picture, side by side as a mosaic, the newest twice as large.
// Our LinkedIn posts (kept on our own site too, Javad 2026-11-24) and published guides; below, one card per live industry
// hub that opens its news. Each post has its own page with the full text, the source and the check-up or newsletter.
export default async function Media({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ k?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { k } = await searchParams;
  const c = copyFor(locale);
  const db = getDb();
  const [posts, pages, sites, future] = await Promise.all([
    publicMedia(db).catch(() => []),
    listPublished(db, locale).catch(() => []),
    listIndustrySites(db, locale).catch(() => []),
    listFuture(db, locale).catch(() => []),
  ]);
  const fc = futureCopy(locale);
  const all = [
    // a post about one trade carries its hub's name, so the mother site never presents it as company-wide (Javad 2026-12-13)
    ...posts.map((p) => {
      const it = postInsight(p, locale, c);
      const hub = companyWide(p) ? null : sites.find((x) => x.industry === p.industry && x.country === p.country);
      return { ...it, meta: [hub?.label, it.meta].filter(Boolean).join(" · "), k: postKind(p.theme) };
    }),
    ...pages.filter((p) => p.type !== "industry-hub" && p.type !== "future").map((p) => ({ ...pageInsight(p, locale, c), k: "guide" as InsightKind })),
    ...future.map((f) => ({ ...futureInsight(f, locale, c), k: "future" as InsightKind })),
  ].sort((a, b) => b.at - a.at);
  const kinds = KINDS.filter((x) => all.some((i) => i.k === x));
  const filter = kinds.includes(k as InsightKind) ? (k as InsightKind) : null;
  const items = filter ? all.filter((i) => i.k === filter) : all;
  const hubs = sites.filter((x) => x.live).map((h) => hubInsight(h, locale, c));
  // the 3D tunnel and mosaic show the newest real pieces (no example titles once there is content)
  const shapes = ["big", "tall", "", "wide", "", "", "tall", ""];
  const art = all.slice(0, 8).map((i, n) => ({ t: i.title, k: c.media.kinds[i.k], tr: i.meta || "", c: shapes[n] ?? "", h: [18, 30, 200, 40, 210, 24, 160, 260][n] ?? 30, u: i.href }));
  return (
    <main>
      <Page3D name="insights" locale={locale} data={{ art }}>
      <div className="lp-wrap section" style={{ paddingTop: 48, paddingBottom: 72 }}>
      <h2 className="lp-page-title">{c.media.title}</h2>
      <p className="lead muted" style={{ margin: "0 0 16px", maxWidth: 760 }}>{c.media.sub}</p>
      <div className="row" style={{ marginBottom: 28 }}>
        <a className="lp-btn or sm" href="#newsletter">{c.media.newsletter}</a>
        <a className="lp-btn line sm" href={MEDIA.linkedinPage} rel="noopener">{c.media.follow}</a>
      </div>
      {/* Future research (Javad 2026-12-13): its own sub-section of Insights, always signposted here */}
      <Link className="fr-band" href={`/${locale}/media/future`}>
        <span className="lp-eyebrow">{fc.band.kicker}</span>
        <b>{fc.band.title}</b>
        <span className="muted">{fc.band.sub}</span>
        <span className="go">{fc.band.cta} →</span>
      </Link>
      {kinds.length > 1 && (
        <nav className="lp-ins-filter" aria-label={c.media.title}>
          <Link className={filter ? "" : "on"} href={`/${locale}/media`}>{c.media.all}</Link>
          {kinds.map((x) => <Link key={x} className={filter === x ? "on" : ""} href={x === "future" ? `/${locale}/media/future` : `/${locale}/media?k=${x}`}>{c.media.kinds[x]}</Link>)}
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
      </div>
      </Page3D>
    </main>
  );
}
