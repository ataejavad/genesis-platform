import { trustCopy } from "@/config/trust-copy";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOCALES } from "@/config/locales";
import { marketplaceCopy } from "@/config/marketplace-copy";
import { areaName } from "@/config/persona-modules";
import { fill, personaPublicCopy } from "@/config/persona-public-copy";
import { getDb } from "@/db";
import { flagOf } from "@/lib/catalog";
import { AppError } from "@/server/errors";
import { publicPersona, type PublicPersona } from "@/server/persona-public";
import { PersonaAsk } from "@/ui/site/PersonaAsk";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ locale: string; slug: string }> };
const brand = process.env.SITE_NAME ?? "Legend Partner";

async function load(slug: string, locale: string): Promise<PublicPersona | null> {
  try {
    return await publicPersona(getDb(), slug, locale);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) return null;
    throw err;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await load(slug, locale);
  if (!p) return {};
  const c = personaPublicCopy(locale);
  return { title: `${p.name} · ${c.aiBadge}`, description: p.summary ?? p.offers.slice(0, 3).join(" · "), alternates: { canonical: `/${locale}/persona/marketplace/${slug}` } };
}

// One company's public Persona (2026-12-12): what the company made public, and its AI Persona that answers for it.
export default async function CompanyPersona({ params }: Props) {
  const { locale, slug } = await params;
  const p = await load(slug, locale);
  if (!p) notFound();
  const c = personaPublicCopy(locale);
  const mc = marketplaceCopy(locale);
  const lang = LOCALES[locale as keyof typeof LOCALES]?.lang ?? "en";
  const dir = LOCALES[locale as keyof typeof LOCALES]?.dir ?? "ltr";
  const tc = trustCopy(lang);
  const names = new Intl.DisplayNames([lang], { type: "region" });
  const country = names.of(p.country) ?? p.country;
  const card = { id: p.id, name: p.name, country, flag: flagOf(p.country), industry: p.industry, industryName: p.industryName, region: p.region, offers: p.offers, needs: p.needs, website: p.website, own: p.own, trust: p.trust };
  const initials = p.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  // schema.org Organization for search engines and AI assistants (public data only)
  const ld = { "@context": "https://schema.org", "@type": "Organization", name: p.name, ...(p.website ? { url: p.website } : {}), ...(p.summary ? { description: p.summary } : {}), address: { "@type": "PostalAddress", addressCountry: p.country, ...(p.region ? { addressRegion: p.region } : {}) }, makesOffer: p.offers.map((o) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: o } })) };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="lp-sec dark lp-mk-hero">
        <div className="lp-wrap">
          <Link className="lp-link back" href={`/${locale}/persona/marketplace`}>{dir === "rtl" ? "→" : "←"} {c.back}</Link>
          <span className="lp-eyebrow">{c.eyebrow}</span>
          <div className="lp-pp-head">
            <span className="mono" aria-hidden="true">{initials}</span>
            <div>
              <h1>{p.name}</h1>
              <p className="lede">{card.flag} {[p.region, country].filter(Boolean).join(", ")}{p.industryName ? ` · ${p.industryName}` : ""}</p>
              <div className="tags"><span className="tag ai">🤖 {c.aiBadge}</span>{p.own && <span className="tag or">{mc.card.own}</span>}<span className="tag">⇄ {mc.card.ai}</span></div>
              {p.trust && (
                <p className="lp-pp-trust small">🛡️ <b>{p.trust.level === "verified" ? tc.publicBadge : tc.publicBasic}</b>{p.trust.since ? ` · ${new Date(p.trust.since).toLocaleDateString(lang === "fa" ? "fa-IR" : lang, { dateStyle: "medium" })}` : ""} · {tc.publicChecks.replace("{list}", p.trust.checks.map((k) => tc.kinds[k]).join(", "))}{p.trust.score != null ? ` · ${tc.score} ${tc.scoreOf.replace("{n}", String(p.trust.score))}` : ""}</p>
              )}
            </div>
          </div>
          {p.summary && <p className="lede" style={{ maxWidth: 760 }}>{p.summary}</p>}
        </div>
      </section>
      <section className="lp-sec paper">
        <div className="lp-wrap lp-pp-grid">
          <div className="lp-pp-facts">
            <div className="lp-card"><h3>{fill(c.offers, p.name)}</h3><ul>{p.offers.map((o) => <li key={o}>{o}</li>)}</ul></div>
            {p.needs.length > 0 && <div className="lp-card"><h3>{fill(c.needs, p.name)}</h3><ul>{p.needs.map((o) => <li key={o}>{o}</li>)}</ul></div>}
            {p.facts.length > 0 && (
              <div className="lp-card"><h3>{fill(c.facts, p.name)}</h3><ul>{p.facts.map((f) => <li key={f.title}><span className="muted">{areaName(f.area, lang)}:</span> {f.title}{f.detail ? ` (${f.detail})` : ""}</li>)}</ul></div>
            )}
            {p.website && <p><a className="lp-link" href={p.website} target="_blank" rel="noopener noreferrer">{mc.card.website} ↗</a></p>}
          </div>
          <div className="lp-card lp-pp-ask">
            <h2>{fill(c.askTitle, p.name)}</h2>
            <p className="muted">{c.askSub}</p>
            <PersonaAsk c={c} mc={mc} card={card} brand={brand} locale={locale} />
          </div>
        </div>
      </section>
    </main>
  );
}
