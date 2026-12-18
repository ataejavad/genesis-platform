import { appsCopy } from "@/config/apps-copy";
import { NUM_LOCALE } from "@/config/portal-copy";
import type { AppView, PartnerRunView } from "@/server/custom-apps";

/*
 * "My apps" cards (Javad 2026-12-17), shared by the portal page, the partner page and the chat card. No hooks, so
 * the same tiles render on the server pages and inside the chat. Nothing here shows a vendor or a real address:
 * "Open" goes to our own page (frame) or our launch link (new tab).
 */

const day = (iso: string, lang: string) => new Intl.DateTimeFormat(NUM_LOCALE[lang] ?? "en-GB", { dateStyle: "medium" }).format(new Date(iso));
const tone: Record<string, string> = { live: "ok", testing: "info", building: "warn", paused: "gray", retired: "gray" };
const openable = (s: string) => s === "live" || s === "testing";

export function AppTile({ app, lang, chat }: { app: AppView; lang: string; chat?: string }) {
  const a = appsCopy(lang);
  const go = app.open === "tab" ? { href: app.launch, target: "_blank", rel: "noopener" } : { href: app.href };
  return (
    <div className="card app-tile">
      <div className="row" style={{ gap: 10, alignItems: "flex-start" }}>
        <span className="app-icon" aria-hidden>{app.icon}</span>
        <div className="grow" style={{ minWidth: 0 }}>
          <b className="app-name">{app.name}</b>
          <div className="row small" style={{ gap: 6, flexWrap: "wrap", marginTop: 4 }}>
            <span className="badge gray">{a.kinds[app.kind] ?? app.kind}</span>
            <span className={`badge ${tone[app.status] ?? "gray"}`}>{a.status[app.status] ?? app.status}</span>
          </div>
        </div>
      </div>
      {app.summary && <p className="small app-sum">{app.summary}</p>}
      <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
        {openable(app.status) ? <a className="btn sm primary" {...go}>{a.open}{app.open === "tab" ? " ↗" : " →"}</a> : <span className="muted small">{a.notReady}</span>}
        {chat && openable(app.status) && <a className="btn sm" href={`${chat}?say=${encodeURIComponent(a.changeAsk.replace("{name}", app.name))}`}>{a.change}</a>}
        <span className="spacer" />
        {openable(app.status) && <span className="muted small">{app.lastOpenedAt ? a.lastOpen.replace("{d}", day(app.lastOpenedAt, lang)) : a.never}</span>}
      </div>
    </div>
  );
}

/** `chat` = the chat home to draft "I would like a change to …" in (customer side). */
export function AppsGrid({ apps, lang, chat }: { apps: AppView[]; lang: string; chat?: string }) {
  return <div className="app-grid">{apps.map((x) => <AppTile key={x.id} app={x} lang={lang} chat={chat} />)}</div>;
}

/** The supplier's list of customer apps they build or run: project code, status, their admin link. */
export function RunsList({ runs, lang }: { runs: PartnerRunView[]; lang: string }) {
  const a = appsCopy(lang);
  return (
    <div className="card list">
      {runs.map((r) => (
        <div key={r.id} className="item">
          <span className="app-icon sm" aria-hidden>{r.icon}</span>
          <div className="grow"><b>{r.name}</b><div className="muted small">{r.projectCode ? `${r.projectCode} · ` : ""}{a.kinds[r.kind] ?? r.kind} · {a.opens.replace("{n}", new Intl.NumberFormat(NUM_LOCALE[lang] ?? "en-GB").format(r.opens))}</div></div>
          <span className={`badge ${tone[r.status] ?? "gray"}`}>{a.status[r.status] ?? r.status}</span>
          {r.adminUrl && <a className="btn sm" href={r.adminUrl} target="_blank" rel="noopener noreferrer">{a.admin} ↗</a>}
        </div>
      ))}
    </div>
  );
}

/** A quick-launch row for the chat home: live apps only, one tap. */
export function AppsStrip({ apps, lang }: { apps: AppView[]; lang: string }) {
  const live = apps.filter((x) => openable(x.status)).slice(0, 6);
  if (!live.length) return null;
  return (
    <div className="app-strip" aria-label={appsCopy(lang).strip}>
      <span className="muted small">{appsCopy(lang).strip}</span>
      {live.map((x) => <a key={x.id} className="app-chip" {...(x.open === "tab" ? { href: x.launch, target: "_blank", rel: "noopener" } : { href: x.href })}><span aria-hidden>{x.icon}</span> {x.name}</a>)}
    </div>
  );
}
