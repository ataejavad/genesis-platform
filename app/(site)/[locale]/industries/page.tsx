import type { Metadata } from "next";
import { getDb } from "@/db";
import { listIndustrySites } from "@/server/industry-sites";
import { structureCopy } from "@/config/structure-copy";
import { SiteCards } from "@/ui/site/Structure";
import { visitorCountries } from "@/ui/site/country";
import { Page3D } from "@/ui/site3d/Page3D";
import { meta3d } from "@/ui/site3d/meta";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return meta3d("industries", (await params).locale, "/industries");
}

// All industries (3D entrance, 2026-12-27): names only, the country is picked inside the industry page (Javad 2026-12-27 17:21).
// Below the story: every live and coming industry hub from the database, and Explore for the full list.
export default async function Industries({ params }: Props) {
  const { locale } = await params;
  const s = structureCopy(locale);
  const sites = await listIndustrySites(getDb(), locale).catch(() => []);
  return (
    <main>
      <Page3D name="industries" locale={locale}>
        <section className="lp-sec" id="all">
          <div className="lp-wrap">
            <h2 className="big">{s.home.sitesTitle}</h2>
            <p className="lede">{s.home.sitesSub}</p>
            <SiteCards s={s} locale={locale} sites={sites} countries={await visitorCountries(locale)} />
            <p style={{ marginTop: 20 }}><a className="lp-btn line sm" href={`/${locale}/explore`}>{s.home.notListed} →</a></p>
          </div>
        </section>
      </Page3D>
    </main>
  );
}
