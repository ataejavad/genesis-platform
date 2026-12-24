import { brainCopy } from "@/config/brain-copy";
import { area as areaDef, AREAS, tr } from "@/config/persona-modules";
import { getDb } from "@/db";
import { requirePartner } from "@/lib/partner-auth";
import { connectionsOf, factsFor, linkedRecords, personaPanel, workPatterns } from "@/server/brain";
import { servicesFor } from "@/server/partners";
import { suggestionsOf } from "@/server/persona-intake";
import { BrainCardView } from "@/ui/portal/BrainCards";
import { ConnectionsPanel, VisibilitySelect } from "@/ui/portal/BrainPanels";
import { PageHead } from "@/ui/Shell";
import { offeringsOf } from "@/server/offerings";
import { PackagesSection } from "@/ui/portal/PackagesSection";

export const dynamic = "force-dynamic";

/*
 * The partner's Persona (2026-12-15, free for partners): Operations = its Brain (what it does, its services, documents,
 * jobs and files with us, connected apps); Face = what a customer sees about it when we match it (no name, no contacts).
 */
export default async function PartnerPersona({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { partner, lang } = await requirePartner();
  const tab = (await searchParams).tab === "face" ? "face" : "ops";
  const b = brainCopy(lang);
  const db = getDb();
  const orgId = partner.orgId;
  if (!orgId) return <main><PageHead title={`🧠 ${b.name}`} sub={b.tabs.opsSub} /></main>;
  const [panel, fresh, facts, publicFacts, linked, work, conns, services] = await Promise.all([personaPanel(db, orgId, lang), suggestionsOf(db, orgId), factsFor(db, orgId, "manager"), factsFor(db, orgId, "outside"), linkedRecords(db, { orgId, partnerId: partner.id }), workPatterns(db, { orgId, partnerId: partner.id }), connectionsOf(db, orgId), servicesFor(db, partner.id)]);
  const packages = tab === "face" ? await offeringsOf(db, orgId) : [];
  return (
    <main className="stack" style={{ maxWidth: 960 }}>
      <PageHead title={`🧠 ${b.name}`} sub={tab === "ops" ? b.tabs.opsSub : b.face.partnerSub} />
      <nav className="ptabs" aria-label="Persona">
        <a href="/partner/persona?tab=ops" className={tab === "ops" ? "on" : ""} aria-current={tab === "ops" ? "page" : undefined}>⚙️ {b.tabs.ops}</a>
        <a href="/partner/persona?tab=face" className={tab === "face" ? "on" : ""} aria-current={tab === "face" ? "page" : undefined}>🌐 {b.tabs.face}</a>
      </nav>

      {tab === "face" ? (
        <>
          <div className="callout small">🎁 {b.face.partnerFree}</div>
          <div className="card stack" style={{ gap: 8 }}>
            <b>{partner.skills.join(" · ")}</b>
            {services.length > 0 && <ul className="wlist">{services.map((s) => <li key={s.id}><span className="grow">{s.title}</span></li>)}</ul>}
          </div>
          <h2>🪞 {b.face.title}</h2>
          <div className="card list">
            {publicFacts.length ? publicFacts.map((x) => (
              <div className="item small" key={x.id}><span>{areaDef(x.area)?.icon ?? "•"}</span><span className="grow">{x.title}</span><VisibilitySelect id={x.id} value={x.visibility} lang={lang} side="partner" /></div>
            )) : <div className="small muted">{b.face.none}</div>}
          </div>

          <PackagesSection rows={packages} lang={lang} side="partner" supplier />
        </>
      ) : (
        <>
          <div className="card stack">
            <div className="row" style={{ gap: 16 }}>
              <div className="ring" style={{ ["--p" as string]: panel.completeness, width: 84, height: 84 }}><div style={{ width: 64, height: 64, fontSize: 18 }} className="num">{panel.completeness}%</div></div>
              <div className="stack grow" style={{ gap: 6 }}>
                <b>{partner.name}</b>
                <a className="btn" href="/partner?ask=build">✦ {b.panel.build}</a>
              </div>
            </div>
          </div>

          {fresh.length > 0 && <BrainCardView card={{ type: "fresh", data: fresh.map((f) => ({ id: f.id, title: f.title, area: f.area })) }} lang={lang} side="partner" />}

          <div className="grid g2">
            {AREAS.filter((a) => facts.some((f) => f.area === a.id)).map((a) => (
              <div className="card stack" key={a.id} style={{ gap: 6 }}>
                <b>{a.icon} {tr(a.name, lang)}</b>
                <div className="list">
                  {facts.filter((f) => f.area === a.id).slice(0, 8).map((x) => (
                    <div className="item small" key={x.id}><span className="grow">{x.title}</span><VisibilitySelect id={x.id} value={x.visibility} lang={lang} side="partner" /></div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <h2>📈 {b.work.title}</h2>
          <div className="grid g3">
            {work.map((w) => <div className="tile" key={w.key}><span className="small muted">{b.work[w.key as keyof typeof b.work]}</span><b className="num">{w.value}</b></div>)}
          </div>

          <h2>🔗 {b.linked.title}</h2>
          <p className="small muted" style={{ marginTop: -6 }}>{b.linked.sub}</p>
          <div className="linkgroups">
            <div className="card stack" style={{ gap: 4 }}>
              <div className="row"><b>🧰 {b.linked.services}</b><span className="spacer" /><span className="badge gray">{services.length}</span></div>
              {services.slice(0, 5).map((s) => <div className="small" key={s.id}><a href="/partner/services">{s.title}</a></div>)}
            </div>
            {linked.map((g) => (
              <div className="card stack" key={g.key} style={{ gap: 4 }}>
                <div className="row"><b>{g.icon} {b.linked[g.key as keyof typeof b.linked]}</b><span className="spacer" /><span className="badge gray">{g.n}</span></div>
                {g.items.length ? g.items.map((it, i) => <div className="small" key={i}>{it.href ? <a href={it.href}>{it.title}</a> : it.title}{it.at ? <span className="muted"> · {it.at}</span> : null}</div>) : <div className="small muted">{b.linked.none}</div>}
              </div>
            ))}
          </div>

          <h2 id="apps">🔌 {b.conn.title}</h2>
          <p className="small muted" style={{ marginTop: -6 }}>{b.conn.sub}</p>
          <ConnectionsPanel data={conns} lang={lang} side="partner" />
        </>
      )}
    </main>
  );
}
