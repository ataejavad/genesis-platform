import type { Metadata } from "next";
import Link from "next/link";
import { copyFor } from "@/config/site-copy";
import { servicesCopy } from "@/config/services-copy";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const s = servicesCopy(locale);
  return { title: s.title, description: s.sub, alternates: { canonical: `/${locale}/services` } };
}

// Every service of the company in one list (doc 13 axis 1): the ladder, then the ongoing service lines.
export default async function Services({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const c = copyFor(locale);
  const s = servicesCopy(locale);
  const href = (id: string) => (id === "buy-sell" ? `/${locale}/buy-sell` : id === "tech-updates" ? `/${locale}/technology-scouting` : `/${locale}/checkup`);
  return (
    <main className="wrap-site section">
      <h1>{s.title}</h1>
      <p className="sub muted">{s.sub}</p>
      <h2>{s.ladder}</h2>
      <div className="ladder">
        {c.ladder.items.map((r) => (
          <div key={r.n} className={`rung ${r.free ? "free" : ""}`}>
            <div className="n">{r.n}</div>
            <h3>{r.title}</h3>
            <p className="muted small">{r.desc}</p>
            <div className="row" style={{ marginTop: 8 }}>
              <b className="small">{r.price}</b>
              <span className="spacer" />
              <Link className={`btn sm ${r.free ? "primary" : ""}`} href={r.free ? `/${locale}/checkup` : `/${locale}/market`}>{r.free ? c.ladder.cta : "→"}</Link>
            </div>
          </div>
        ))}
      </div>
      <h2 style={{ marginTop: 32 }}>{s.lines}</h2>
      <div className="grid g2">
        {s.items.map((i) => (
          <Link key={i.id} className="tile" href={href(i.id)}>
            <div className="row"><span className="ico">{i.icon}</span><b style={{ flex: 1 }}>{i.title}</b>{i.status && <span className="badge ok">{i.status}</span>}</div>
            <div className="muted">{i.desc}</div>
            <div className="row small"><b>{i.price}</b><span className="spacer" /><span>{s.more} →</span></div>
          </Link>
        ))}
      </div>
    </main>
  );
}
