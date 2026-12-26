import Link from "next/link";
import { marketplaceCopy } from "@/config/marketplace-copy";
import { networkCopy } from "@/config/network-copy";

/**
 * Persona Marketplace on the Persona page: LIVE (Javad 2026-12-12: "not coming soon, a service we deliver now").
 * Result first, the marketplace as the explanation, then the two ways in: see the companies, or show your own.
 */
export function PersonaNetwork({ locale }: { locale: string }) {
  const c = networkCopy(locale);
  const mk = `/${locale}/persona/marketplace`;
  return (
    <section className="lp-sec dark lp-net" id="network" aria-labelledby="net-title">
      <div className="lp-wrap">
        <span className="lp-eyebrow">{c.eyebrow}</span>
        <h2 className="big" id="net-title">{c.title}</h2>
        <p className="lede">{c.sub}</p>
        <div className="lp-net-grid">
          <ol className="lp-net-steps">
            {c.steps.map((s, i) => (
              <li key={s.t}><span className="n">0{i + 1}</span><div><h3>{s.t}</h3><p>{s.d}</p></div></li>
            ))}
          </ol>
          <div className="lp-net-join">
            <p className="lp-net-status">{c.status}</p>
            <div className="ctas" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <Link className="lp-btn or" href={mk}>{marketplaceCopy(locale).see} →</Link>
              <Link className="lp-btn ghost" href={`${mk}?tab=companies#list`}>{c.list}</Link>
            </div>
            <p className="lp-net-trust"><Link className="lp-link" href="/portal/company" style={{ color: "inherit" }}>{c.customer}</Link></p>
            <p className="lp-net-trust">🔒 {c.trust}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
