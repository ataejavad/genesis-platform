import { personaCopy } from "@/config/persona-copy";
import { area as areaDef, tr } from "@/config/persona-modules";
import { fmtEur, NUM_LOCALE } from "@/config/portal-copy";
import { getDb } from "@/db";
import { requireCustomer } from "@/lib/portal-auth";
import { companyFile } from "@/server/persona";
import { intakesOf, suggestionsOf } from "@/server/persona-intake";
import { publicSide } from "@/server/persona-public";
import { AskPersona, ClaimButton, FeedBox, KeepAll, ModuleAsk, PublishBox, SuggestionButtons, TaskButtons } from "@/ui/portal/CompanyFile";
import { PageHead } from "@/ui/Shell";
import { offeringsOf } from "@/server/offerings";
import { PackagesSection } from "@/ui/portal/PackagesSection";
import { brainCopy } from "@/config/brain-copy";
import { canSee, connectionsOf, factsFor, linkedRecords, workPatterns } from "@/server/brain";
import { ConnectionsPanel, VisibilitySelect } from "@/ui/portal/BrainPanels";

export const dynamic = "force-dynamic";

const BADGE: Record<string, string> = { active: "ok", interested: "warn", open: "ai", waitlist: "gray" };

/*
 * "Your company file" (doc 00 §10): free, visible from month 1, the place every
 * service module reads from and writes to. Adding something is a sentence in the conversation (no forms): "Tell us"
 * opens the home chat with the area named; the team or an agent turns it into facts. The outward Persona (public page,
 * Marketplace) is the paid level 5 (Javad 2026-12-13): without the plan the company asks for it.
 */
export default async function CompanyFilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user, org, lang, role } = await requireCustomer();
  const tab = (await searchParams).tab === "face" ? "face" : "ops";
  const c = personaCopy(lang);
  const b = brainCopy(lang);
  const db = getDb();
  const f = await companyFile(db, { type: "user", id: user.id }, org.id, lang);
  const [suggestions, intakes, outside, linked, work, conns, publicFacts] = await Promise.all([suggestionsOf(db, org.id), intakesOf(db, org.id, 5), publicSide(db, org.id), linkedRecords(db, { orgId: org.id }), workPatterns(db, { orgId: org.id }), connectionsOf(db, org.id), factsFor(db, org.id, "outside")]);
  const packages = tab === "face" ? await offeringsOf(db, org.id) : [];
  // managers see "managers only" facts; everyone else in the company does not (4 visibility levels)
  const viewer = role === "owner" ? "manager" : "member";
  const brand = process.env.SITE_NAME ?? "Legend Partner";
  const locale = { it: "it-it", de: "de-de", fa: "fa-ir" }[lang] ?? "en-gb";
  const day = (d: Date) => new Intl.DateTimeFormat(NUM_LOCALE[lang] ?? "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" }).format(d);
  const tell = (areaName: string) => `/portal?say=${encodeURIComponent(c.tellPrefill.replace("{area}", areaName))}`;
  const src = (s: string) => c.sources[s.split(":")[0]] ?? s;
  const people = new Map(f.people.map((p) => [p.id, p]));
  return (
    <main className="stack" style={{ maxWidth: 960 }}>
      <PageHead title={`🧠 ${b.name}`} sub={tab === "ops" ? b.tabs.opsSub : b.tabs.faceSub} />
      <nav className="ptabs" aria-label="Persona">
        <a href="/portal/company?tab=ops" className={tab === "ops" ? "on" : ""} aria-current={tab === "ops" ? "page" : undefined}>⚙️ {b.tabs.ops}</a>
        <a href="/portal/company?tab=face" className={tab === "face" ? "on" : ""} aria-current={tab === "face" ? "page" : undefined}>🌐 {b.tabs.face}</a>
      </nav>

      {tab === "face" && (
        <>
      <h2>🌐 {c.outside.title}</h2>
      <div className="card stack" style={{ gap: 8 }}>
        <p className="small muted" style={{ margin: 0 }}>{c.outside.sub}</p>
        <div className="row small" style={{ gap: 12, flexWrap: "wrap" }}>
          <span>{c.outside.publicCount.replace("{n}", String(outside.publicFacts)).replace("{o}", String(outside.publicOffers))}</span>
          {outside.listing && <span className={`badge ${outside.listing.status === "live" ? "ok" : outside.listing.status === "pending" ? "warn" : "gray"}`}>{c.outside.status[outside.listing.status] ?? outside.listing.status}</span>}
          {outside.listing?.status === "live" && <a className="btn sm" href={`/${locale}/persona/marketplace/${outside.listing.slug}`} target="_blank" rel="noopener">{c.outside.open} ↗</a>}
          {outside.listing && <span className="muted">{c.outside.requests.replace("{n}", String(outside.requests))}</span>}
        </div>
        {outside.canShow
          ? <PublishBox c={c} brand={brand} email0={user.email ?? ""} status={outside.listing?.status ?? null} canPublish={outside.publicOffers > 0} />
          : <AskPersona c={c} asked={outside.asked} />}
      </div>

          <h2>🪞 {b.face.title}</h2>
          <div className="card list">
            <p className="small muted" style={{ margin: 0 }}>{b.face.sub}</p>
            {publicFacts.length ? publicFacts.map((x) => (
              <div className="item small" key={x.id}><span>{areaDef(x.area)?.icon ?? "•"}</span><span className="grow">{x.title}{x.detail ? <span className="muted"> · {x.detail}</span> : null}</span><VisibilitySelect id={x.id} value={x.visibility} lang={lang} side="portal" /></div>
            )) : <div className="small muted">{b.face.none}</div>}
          </div>

          <PackagesSection rows={packages} lang={lang} side="portal" supplier={false} />
        </>
      )}

      {tab === "ops" && (<>
      <div className="card stack">
        <div className="row" style={{ gap: 16 }}>
          <div className="ring" style={{ ["--p" as string]: f.completeness, width: 84, height: 84 }}><div style={{ width: 64, height: 64, fontSize: 18 }} className="num">{f.completeness}%</div></div>
          <div className="stack" style={{ gap: 4, flex: 1, minWidth: 220 }}>
            <b>{org.name}</b>
            {f.summary && <div className="small">{f.summary}</div>}
            <div className="small muted">{c.complete.replace("{n}", String(f.completeness))} · {c.completeHint}</div>
            {f.monthlyCosts > 0 && <div className="small">💶 {c.costs.replace("{eur}", fmtEur(f.monthlyCosts, lang))}</div>}
          </div>
        </div>
        {f.persona.stage === "seed" && f.persona.seededFrom === "company_page" && (
          <div className="callout row small"><span>{c.seedNote}</span><span className="spacer" /><ClaimButton c={c} /></div>
        )}
      </div>

      <h2>📥 {c.feed.title}</h2>
      <div className="card stack" style={{ gap: 8 }}>
        <p className="small muted" style={{ margin: 0 }}>{c.feed.sub}</p>
        <FeedBox c={c} />
        {intakes.length > 0 && (
          <div className="list">
            <div className="small muted">{c.feed.recent}</div>
            {intakes.map((i) => (
              <div className="item small" key={i.id}>
                <span>{i.kind === "website" ? "🌐" : i.kind === "file" ? "📎" : "✍️"}</span>
                <span className="grow">{i.label}</span>
                <span className="muted">{c.feed.by[i.readBy] ?? ""}{i.suggested ? ` · ${i.suggested}` : ""}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {suggestions.length > 0 && (
        <>
          <h2>🔎 {c.suggest.title}</h2>
          <div className="card list">
            <div className="row small"><span className="muted grow">{c.suggest.sub}</span><KeepAll c={c} /></div>
            {suggestions.map((x) => {
              const a = areaDef(x.area);
              return (
                <div className="item small" key={x.id}>
                  <span title={a ? tr(a.name, lang) : x.area}>{a?.icon ?? "•"}</span>
                  <span className="grow">{x.title}{x.detail ? <span className="muted"> · {x.detail}</span> : null}{x.dueAt ? <span className="muted"> · {day(x.dueAt)}</span> : null}{x.amountEur ? <span className="muted"> · {fmtEur(x.amountEur, lang)}</span> : null}</span>
                  <SuggestionButtons id={x.id} visibility={x.visibility} c={c} />
                </div>
              );
            })}
          </div>
        </>
      )}

      <h2>⏰ {c.renewals}</h2>
      <div className="card list">
        {f.renewals.length ? f.renewals.map((r) => (
          <div className="item small" key={r.id}>
            <span>📝</span>
            <span className="grow">{c.renewalLine.replace("{title}", r.title).replace("{date}", day(r.dueAt!))}</span>
            {r.amountEur ? <span className="num muted">{fmtEur(r.amountEur, lang)}</span> : null}
          </div>
        )) : <div className="small muted">{c.renewalsNone}</div>}
        <div className="small muted" style={{ paddingTop: 6 }}>{c.remindNote}</div>
      </div>

      {f.tasks.length > 0 && (
        <>
          <h2>🗒️ {c.tasks}</h2>
          <p className="small muted" style={{ marginTop: -6 }}>⚖️ {c.tasksNote}</p>
          <div className="card list">
            {f.tasks.map((t) => (
              <div className="item small" key={t.id}>
                <span className="grow"><b>{t.title}</b>{t.why ? <span className="muted"> · {t.why}</span> : null}{t.assigneeId && people.get(t.assigneeId) ? <span className="muted"> → {people.get(t.assigneeId)!.name}</span> : null}{t.dueAt ? <span className="muted"> · {day(t.dueAt)}</span> : null}</span>
                <TaskButtons id={t.id} status={t.status} c={c} />
              </div>
            ))}
          </div>
        </>
      )}

      <h2>📂 {c.areas}</h2>
      <div className="grid g2">
        {f.areas.filter((a) => a.id !== "people").map((a) => (
          <div className="card stack" key={a.id} style={{ gap: 6 }}>
            <div className="row"><b>{a.icon} {a.name}</b><span className="spacer" /><a className="btn sm" href={tell(a.name)}>✍️ {c.tell}</a></div>
            {a.facts.length ? (
              <div className="list">
                {a.facts.filter((x) => canSee(viewer, x.visibility)).slice(0, 8).map((x) => (
                  <div className="item small" key={x.id} title={c.from.replace("{source}", src(x.source))}>
                    <span className="grow">{x.title}{x.detail ? <span className="muted"> · {x.detail}</span> : null}{x.dueAt ? <span className="muted"> · {day(x.dueAt)}</span> : null}{typeof x.data?.sourceUrl === "string" ? <> · <a className="muted" href={x.data.sourceUrl} rel="nofollow noopener" target="_blank">{String(x.data.sourceName ?? "")}</a></> : null}</span>
                    {x.amountEur ? <span className="num">{fmtEur(x.amountEur, lang)}</span> : null}
                    <VisibilitySelect id={x.id} value={x.visibility} lang={lang} side="portal" />
                  </div>
                ))}
              </div>
            ) : <div className="small muted">{a.empty}</div>}
          </div>
        ))}
      </div>

      <h2>👥 {c.people}</h2>
      <div className="card list">
        {f.people.length ? f.people.map((p) => (
          <div className="item small" key={p.id}>
            <span>{p.kind === "agent" ? "🤖" : "🙂"}</span>
            <span className="grow"><b>{p.name}</b> · {p.role}{p.managerId && people.get(p.managerId) ? <span className="muted"> → {people.get(p.managerId)!.name}</span> : null}</span>
            {p.isManager && <span className="badge ok">{c.manager}</span>}
            {p.kind === "agent" && <span className="badge ai">{c.agent}</span>}
          </div>
        )) : <div className="small muted">{areaDef("people") ? tr(areaDef("people")!.empty, lang) : ""}</div>}
        <div style={{ paddingTop: 6 }}><a className="btn sm" href={tell(c.people)}>✍️ {c.tell}</a></div>
      </div>

      <h2>📈 {b.work.title}</h2>
      <p className="small muted" style={{ marginTop: -6 }}>{b.work.sub}</p>
      <div className="grid g4">
        {work.map((w) => <div className="tile" key={w.key}><span className="small muted">{b.work[w.key as keyof typeof b.work]}</span><b className="num">{w.value}</b></div>)}
      </div>

      <h2>🔗 {b.linked.title}</h2>
      <p className="small muted" style={{ marginTop: -6 }}>{b.linked.sub}</p>
      <div className="linkgroups">
        {linked.map((g) => (
          <div className="card stack" key={g.key} style={{ gap: 4 }}>
            <div className="row"><b>{g.icon} {b.linked[g.key as keyof typeof b.linked]}</b><span className="spacer" /><span className="badge gray">{g.n}</span></div>
            {g.items.length ? g.items.map((it, i) => <div className="small" key={i}>{it.href ? <a href={it.href}>{it.title}</a> : it.title}{it.at ? <span className="muted"> · {it.at}</span> : null}</div>) : <div className="small muted">{b.linked.none}</div>}
          </div>
        ))}
      </div>

      <h2 id="apps">🔌 {b.conn.title}</h2>
      <p className="small muted" style={{ marginTop: -6 }}>{b.conn.sub}</p>
      <ConnectionsPanel data={conns} lang={lang} side="portal" />

      <h2>🧩 {c.modules}</h2>
      <p className="small muted" style={{ marginTop: -6 }}>{c.modulesNote}</p>
      <div className="grid g3">
        {f.modules.map((m) => (
          <div className="tile" key={m.id}>
            <div className="row"><span className="ico">{m.icon}</span><b>{m.name}</b></div>
            <div className="small">{m.result}</div>
            <div className="small muted">{c.usesAreas.replace("{areas}", m.reads.map((a) => { const d = areaDef(a); return d ? `${d.icon} ${tr(d.name, lang)}` : a; }).join(", "))}</div>
            {m.highRisk && <div className="small muted">⚖️ {c.highRisk}</div>}
            <div className="row small"><span className={`badge ${BADGE[m.state] ?? "gray"}`}>{c.state[m.state]}</span><span className="spacer" />{(m.state === "open" || m.state === "waitlist") && <ModuleAsk id={m.id} c={c} />}</div>
          </div>
        ))}
      </div>

      </>)}

      <p className="small muted">🔒 {c.privacy}</p>
    </main>
  );
}
