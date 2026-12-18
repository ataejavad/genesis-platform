import { portalDir, NUM_LOCALE } from "@/config/portal-copy";
import { sharingCopy } from "@/config/sharing-copy";
import { getDb } from "@/db";
import { openShared } from "@/server/sharing";

export const dynamic = "force-dynamic";

const day = (iso: string, lang: string) => new Intl.DateTimeFormat(NUM_LOCALE[lang] ?? "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
const tone: Record<string, string> = { ok: "ok", expiring: "warn", expired: "bad", missing: "gray" };

// The provider's view of what a company shared: read-only, exactly the ticked part, live from its Persona. Every
// opening is logged for the company. An unknown, stopped or expired link shows one neutral line.
export default async function SharedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await openShared(getDb(), token, "page");
  if (!d) {
    return <main className="stack" style={{ maxWidth: 720, margin: "60px auto", padding: 16 }}><div className="card">{sharingCopy("en").page.gone}<br /><span className="muted small">{sharingCopy("it").page.gone}</span></div></main>;
  }
  const c = sharingCopy(d.locale).page;
  const s = sharingCopy(d.locale);
  return (
    <main dir={portalDir(d.locale)} className="stack" style={{ maxWidth: 820, margin: "32px auto", padding: 16, gap: 14 }}>
      <div>
        <h1 style={{ margin: 0 }}>{c.title.replace("{company}", d.company)}</h1>
        <p className="muted small">{c.sub.replace("{company}", d.company).replace("{us}", d.us).replace("{d}", day(d.expiresAt, d.locale))}</p>
      </div>
      {d.purpose && <div className="card"><b>{c.purpose}:</b> {d.purpose}</div>}
      {d.details.length > 0 && (
        <div className="card"><h3 style={{ marginTop: 0 }}>{c.details}</h3>
          <table className="table"><tbody>{d.details.map((x) => <tr key={x.key}><td className="muted" style={{ width: "40%" }}>{x.label}</td><td style={{ wordBreak: "break-word" }}>{x.value ?? "—"}</td></tr>)}</tbody></table>
        </div>
      )}
      {d.documents.length > 0 && (
        <div className="card"><h3 style={{ marginTop: 0 }}>{c.docs}</h3>
          <ul className="wlist">{d.documents.map((x) => <li key={x.key}><span className="grow">{x.label}</span><span className={`badge ${tone[x.state] ?? "gray"}`}>{x.state === "missing" ? s.docMissing : x.validUntil ? (x.state === "expired" ? s.docExpired : s.docValid).replace("{d}", day(x.validUntil, d.locale)) : "✓"}</span></li>)}</ul>
        </div>
      )}
      {d.files.length > 0 && (
        <div className="card"><h3 style={{ marginTop: 0 }}>{c.files}</h3>
          <ul className="wlist">{d.files.map((f) => <li key={f.id}><span className="grow">📄 {f.name} <span className="muted small">{Math.max(1, Math.round(f.size / 1024))} KB</span></span><a className="btn sm" href={`/share/${token}/file/${f.id}`} rel="noopener">{c.download}</a></li>)}</ul>
        </div>
      )}
      {d.profile.some((a) => a.items.length) && (
        <div className="card"><h3 style={{ marginTop: 0 }}>{c.areas}</h3>
          {d.profile.filter((a) => a.items.length).map((a) => (
            <div key={a.area}><b className="small">{a.label}</b><ul className="small" style={{ marginTop: 4 }}>{a.items.map((i, n) => <li key={n}>{i.title}{i.detail ? <span className="muted"> · {i.detail}</span> : null}</li>)}</ul></div>
          ))}
        </div>
      )}
      <p className="muted small">{c.api} <code>/api/v1/share/{token.slice(0, 6)}…</code></p>
    </main>
  );
}
