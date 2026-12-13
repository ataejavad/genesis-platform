import type { Metadata } from "next";
import Link from "next/link";
import { LEVELS } from "@/config/site-structure";
import { pick } from "@/mock/site";
import { LOCALES } from "@/config/locales";
import { personaPublicCopy } from "@/config/persona-public-copy";
import { structureCopy } from "@/config/structure-copy";
import { getDb } from "@/db";
import { liveOf } from "@/lib/catalog";
import { getCatalog } from "@/server/catalog";
import { visitorCountries, visitorIndustry } from "@/ui/site/country";
import { StartPersona } from "@/ui/site/StartPersona";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string }> };
const brand = process.env.SITE_NAME ?? "Legend Partner";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const c = personaPublicCopy(locale).start;
  return { title: c.title, description: c.sub, alternates: { canonical: `/${locale}/persona/start` } };
}

// "Open your free company file" (2026-12-12; renamed 2026-12-13: Persona is the paid level 5, so this free start is
// level 1, never called Persona): self-serve, no call needed; the invite email opens the dashboard.
export default async function StartPage({ params }: Props) {
  const { locale } = await params;
  const c = personaPublicCopy(locale).start;
  const s = structureCopy(locale);
  const lang = LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
  const dir = LOCALES[locale as keyof typeof LOCALES]?.dir ?? "ltr";
  const [cat, countries, ind] = await Promise.all([getCatalog(getDb()), visitorCountries(locale), visitorIndustry().catch(() => undefined)]);
  const industries = liveOf(cat).map((i) => ({ slug: i.slug, name: (i.name as Record<string, string>)[lang] ?? i.name.en }));
  return (
    <main>
      <section className="lp-sec dark lp-mk-hero">
        <div className="lp-wrap lp-mk-join">
          <div>
            <Link className="lp-link back" href={`/${locale}/transformation#path`}>{dir === "rtl" ? "→" : "←"} {s.nav.packages}</Link>
            <span className="lp-eyebrow">{LEVELS[0].level} · {pick(LEVELS[0].name, locale)}</span>
            <h1>{c.title}</h1>
            <p className="lede">{c.sub}</p>
            <ul className="lp-net-steps" style={{ marginTop: 24 }}>
              {s.home.how.steps.map((x, i) => <li key={x.t}><span className="n">0{i + 1}</span><div><h3>{x.t}</h3><p>{x.d}</p></div></li>)}
            </ul>
          </div>
          <div className="lp-net-join">
            <StartPersona c={c} brand={brand} locale={locale} country={countries[0] ?? "IT"} industries={industries} industry0={ind?.slug ?? null} />
            <p className="lp-net-trust">🔒 {c.note}</p>
          </div>
        </div>
      </section>
    </main>
  );
}
