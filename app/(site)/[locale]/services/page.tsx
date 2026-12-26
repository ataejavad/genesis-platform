import { whiteLabelProducts } from "@/ui/site/white-label";
import type { Metadata } from "next";
import Link from "next/link";
import { homeCopy } from "@/config/home-copy";
import { structureCopy } from "@/config/structure-copy";
import { customCopy } from "@/config/custom-copy";
import { Groups } from "@/ui/site/Structure";
import { PathTable } from "@/ui/site/Path";
import { HomeDoors, HomePath } from "@/ui/site/HomePath";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const p = homeCopy(locale).page;
  return { title: p.title, description: p.sub, alternates: { canonical: `/${locale}/services` } };
}

// Every service of the company in one place (redesign 2026-12-26): the one path (free check → Grow → Run → Independent)
// with every service on its stage, the two ways in, the ready solutions that can be ordered alone, and levels 0–5 as the ruler.
export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const hc = homeCopy(locale);
  const st = structureCopy(locale);
  const cs = customCopy(locale);
  return (
    <main>
      <section className="lp-sec tight" style={{ paddingBottom: 0 }}>
        <div className="lp-wrap">
          <h1 style={{ fontSize: 48, lineHeight: 1.05, margin: "0 0 14px" }}>{hc.page.title}</h1>
          <p className="lede" style={{ marginBottom: 0 }}>{hc.page.sub}</p>
        </div>
      </section>
      <HomePath c={hc} locale={locale} showAll={false} />
      <HomeDoors c={hc} locale={locale} />
      <section className="lp-sec" id="solutions">
        <div className="lp-wrap">
          <h2 className="big">{hc.page.solutions}</h2>
          <p className="lede">{hc.page.solutionsSub}</p>
          <Groups s={st} locale={locale} extra={await whiteLabelProducts()} />
          <p style={{ marginTop: 24 }}><Link className="lp-btn line sm" href={`/${locale}/transformation#custom`}>{cs.chat} →</Link></p>
        </div>
      </section>
      <section className="lp-sec dark" id="levels">
        <div className="lp-wrap">
          <h2 className="big">{hc.page.ruler}</h2>
          <p className="lede">{hc.page.rulerSub}</p>
          <PathTable locale={locale} from="services" />
        </div>
      </section>
    </main>
  );
}
