import Link from "next/link";
import { marketplaceCopy } from "@/config/marketplace-copy";
import { networkCopy } from "@/config/network-copy";
import { NetworkJoin } from "./NetworkJoin";

/**
 * "Coming soon: Persona Marketplace" on the Persona page (Javad 2026-12-11; not a main menu item until 20 paying customers
 * and the waiting-list target, see src/server/persona-network.ts). Result first, the marketplace as the explanation.
 */
export function PersonaNetwork({ locale, country, industry, brand }: { locale: string; country: string; industry: string | null; brand: string }) {
  const c = networkCopy(locale);
  return (
    <section className="lp-sec dark lp-net" id="network" aria-labelledby="net-title">
      <div className="lp-wrap">
        <span className="lp-eyebrow">{c.eyebrow}</span>
        <h2 className="big" id="net-title">{c.title}</h2>
        <p className="lede">{c.sub}</p>
        <Link className="lp-btn ghost" style={{ marginTop: 18 }} href={`/${locale}/persona/marketplace`}>{marketplaceCopy(locale).see} →</Link>
        <div className="lp-net-grid">
          <ol className="lp-net-steps">
            {c.steps.map((s, i) => (
              <li key={s.t}><span className="n">0{i + 1}</span><div><h3>{s.t}</h3><p>{s.d}</p></div></li>
            ))}
          </ol>
          <div className="lp-net-join">
            <p className="lp-net-status">{c.status}</p>
            <NetworkJoin c={c} brand={brand} locale={locale} country={country} industry={industry} />
            <p className="lp-net-trust">🔒 {c.trust}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
