import type { Metadata } from "next";
import Link from "next/link";
import { copyFor } from "@/config/site-copy";
import { investorsCopy } from "@/config/investors-copy";
import { Page3D } from "@/ui/site3d/Page3D";
import { meta3d } from "@/ui/site3d/meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return meta3d("about", (await params).locale, "/about");
}

// Public vision only. The long-term internal vision (doc 08) is never stated on the site.
export default async function About({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const c = copyFor(locale);
  return (
    <main>
      <Page3D name="about" locale={locale}>
        <section className="lp-sec" id="vision">
          <div className="lp-wrap" style={{ maxWidth: 860 }}>
            <h2 className="big">{c.about.title}</h2>
            <p className="lead" style={{ fontSize: 24, fontWeight: 700, margin: "12px 0 24px" }}>{c.about.vision}</p>
            <div className="stack" style={{ gap: 12 }}>
              {c.about.points.map((p) => <div key={p} className="card">{p}</div>)}
            </div>
            <div className="row" style={{ marginTop: 24 }}>
              <Link className="btn primary" href={`/${locale}/checkup`}>{c.nav.checkup}</Link>
              <Link className="btn" href={`/${locale}/partners`}>{c.nav.partners}</Link>
              <Link className="btn" href={`/${locale}/investors`}>{investorsCopy(locale).meta.nav}</Link>
            </div>
          </div>
        </section>
      </Page3D>
    </main>
  );
}
