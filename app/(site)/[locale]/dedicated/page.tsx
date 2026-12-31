import type { Metadata } from "next";
import { CustomSection } from "@/ui/site/CustomSection";
import { Page3D } from "@/ui/site3d/Page3D";
import { meta3d } from "@/ui/site3d/meta";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return meta3d("dedicated", (await params).locale, "/dedicated");
}

// A dedicated solution (Javad approved 2026-12-12; own page in the 3D site, "How to start" 2026-12-27): fixed-price diagnosis,
// a supplier builds it, a monthly fee runs it. The request form is the live one.
export default async function DedicatedPage({ params }: Props) {
  const { locale } = await params;
  return (
    <main>
      <Page3D name="dedicated" locale={locale}>
        <section className="lp-sec dark" id="custom">
          <div className="lp-wrap">
            <CustomSection locale={locale} from="dedicated" />
          </div>
        </section>
      </Page3D>
    </main>
  );
}
