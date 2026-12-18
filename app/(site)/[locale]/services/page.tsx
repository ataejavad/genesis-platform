import { whiteLabelProducts } from "@/ui/site/white-label";
import type { Metadata } from "next";
import Link from "next/link";
import { servicesCopy } from "@/config/services-copy";
import { structureCopy } from "@/config/structure-copy";
import { customCopy } from "@/config/custom-copy";
import { Groups } from "@/ui/site/Structure";
import { PathTable } from "@/ui/site/Path";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const s = servicesCopy(locale);
  return { title: s.title, description: s.sub, alternates: { canonical: `/${locale}/services` } };
}

// Every service of the company in one place (Javad 2026-12-13): two groups, then the ongoing service lines.
//   1 Solutions: single results, bought on their own (five areas), plus the dedicated solution for unlisted problems.
//   2 AI transformation: the one path L0 free check-up … L5 Persona (paid).
export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const s = servicesCopy(locale);
  const st = structureCopy(locale);
  const cs = customCopy(locale);
  const href = (id: string) => (id === "buy-sell" ? `/${locale}/buy-sell` : id === "tech-updates" ? `/${locale}/technology-scouting` : `/${locale}/checkup`);
  return (
    <main>
      <section className="lp-sec">
        <div className="lp-wrap">
          <h1 style={{ fontSize: 48, lineHeight: 1.05, margin: "0 0 14px" }}>{s.title}</h1>
          <p className="lede">{s.sub}</p>
          <h2 className="big" id="solutions" style={{ marginTop: 40 }}>{s.groupA}</h2>
          <p className="lede">{s.groupASub}</p>
          <Groups s={st} locale={locale} extra={await whiteLabelProducts()} />
          <p style={{ marginTop: 24 }}><Link className="lp-btn line sm" href={`/${locale}/transformation#custom`}>{cs.chat} →</Link></p>
        </div>
      </section>
      <section className="lp-sec dark" id="path">
        <div className="lp-wrap">
          <h2 className="big">{s.groupB}</h2>
          <p className="lede">{s.groupBSub}</p>
          <PathTable locale={locale} from="services" />
        </div>
      </section>
      <section className="lp-sec">
        <div className="lp-wrap">
          <h2 className="big">{s.lines}</h2>
          <div className="grid g2">
            {s.items.map((i) => (
              <Link key={i.id} className="tile" href={href(i.id)}>
                <div className="row"><span className="ico">{i.icon}</span><b style={{ flex: 1 }}>{i.title}</b>{i.status && <span className="badge ok">{i.status}</span>}</div>
                <div className="muted">{i.desc}</div>
                <div className="row small"><b>{i.price}</b><span className="spacer" /><span>{s.more} →</span></div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
