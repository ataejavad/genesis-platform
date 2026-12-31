import type { Metadata } from "next";
import { heroCopy } from "@/config/hero-copy";
import { structureCopy } from "@/config/structure-copy";
import { siteContact } from "@/config/site-media";
import { BuyerPreview, CustomerFinding } from "@/ui/site/BuyerPreview";
import { visitorCountries } from "@/ui/site/country";
import { Page3D } from "@/ui/site3d/Page3D";
import { meta3d } from "@/ui/site3d/meta";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return meta3d("customer-finding", (await params).locale, "/customer-finding");
}

// Customer finding (3D, Javad 2026-12-27; live 2026-12-31): win back unanswered quotes, then find new buyers with the live
// buyer search that used to sit on the old home.
export default async function CustomerFindingPage({ params }: Props) {
  const { locale } = await params;
  const h = heroCopy(locale);
  const s = structureCopy(locale);
  const contact = siteContact();
  const cc = (await visitorCountries(locale))[0] ?? "IT";
  const where = new Intl.DisplayNames([locale.slice(0, 2)], { type: "region" }).of(cc) ?? cc;
  return (
    <main>
      <Page3D name="customer-finding" locale={locale}>
        <CustomerFinding h={h} />
        <section className="lp-sec paper" id="find-buyers">
          <div className="lp-wrap">
            <BuyerPreview locale={locale} h={h} q={s.quick} brand={process.env.SITE_NAME ?? "Legend Partner"} contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} where={where} />
          </div>
        </section>
      </Page3D>
    </main>
  );
}
