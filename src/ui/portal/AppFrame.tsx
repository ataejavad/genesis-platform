import { appsCopy } from "@/config/apps-copy";
import type { AppView } from "@/server/custom-apps";

/** An app shown inside our portal: our header and menu around it, a new-tab fallback for apps that refuse frames. */
export function AppFrame({ app, lang, back, ready, notReady }: { app: AppView; lang: string; back: string; ready: boolean; notReady: string }) {
  const a = appsCopy(lang);
  return (
    <main className="stack" style={{ gap: 12 }}>
      <div className="app-frame-head">
        <a className="btn sm" href={back}>← {a.back}</a>
        <span className="app-icon sm" aria-hidden>{app.icon}</span>
        <b className="grow">{app.name}</b>
        {ready && <a className="btn sm" href={app.launch} target="_blank" rel="noopener">{a.openTab} ↗</a>}
      </div>
      {ready ? (
        <>
          <iframe className="app-frame" src={app.launch} title={app.name} referrerPolicy="no-referrer" allow="clipboard-write; fullscreen" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads" />
          <p className="muted small" style={{ margin: 0 }}>{a.frameHelp}</p>
        </>
      ) : (
        <div className="card muted">{notReady}</div>
      )}
    </main>
  );
}
