import type { Metadata } from "next";
import Link from "next/link";
import { homeCopy } from "@/config/home-copy";
import { SingleServices } from "@/ui/site/HomePath";
import { Page3D } from "@/ui/site3d/Page3D";
import { meta3d } from "@/ui/site3d/meta";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return meta3d("areas", (await params).locale, "/services");
}

// Services by business area (3D, Javad 2026-12-27; live 2026-12-31), the customer lifecycle, then every single service
// with its own page (Javad 2026-12-31: service pages stay).
export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const hc = homeCopy(locale);
  return (
    <main>
      <Page3D name="areas" locale={locale}>
        <section className="lp-sec" id="single">
          <div className="lp-wrap">
            <h2 className="big">{hc.page.single}</h2>
            <p className="lede">{hc.page.singleSub}</p>
            <SingleServices c={hc} locale={locale} />
            <p style={{ marginTop: 24 }}><Link className="lp-btn line sm" href={`/${locale}/dedicated`}>{hc.page.custom} →</Link></p>
          </div>
        </section>
      </Page3D>
    </main>
  );
}
