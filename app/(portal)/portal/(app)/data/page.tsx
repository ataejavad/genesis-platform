import { getDb } from "@/db";
import { portalCopy } from "@/config/portal-copy";
import { requireCustomer } from "@/lib/portal-auth";
import { exportPartCount } from "@/server/data-export";
import { RequestButton } from "@/ui/portal/RequestForm";
import { PageHead } from "@/ui/Shell";

export default async function PortalData() {
  const { org, lang } = await requireCustomer();
  const t = portalCopy(lang);
  const d = t.page.data;
  const parts = await exportPartCount(getDb(), org.id);
  return (
    <main className="stack" style={{ maxWidth: 760 }}>
      <PageHead title={d.title} sub={d.sub} />
      <div className="card stack">
        <p style={{ margin: 0 }}>{d.own}</p>
        <ul style={{ margin: 0 }}>
          {d.inside.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <div className="row">
          <a className="btn primary" href="/portal/data/export" download>⬇ {d.export}</a>
          {parts > 1 &&
            Array.from({ length: parts - 1 }, (_, i) => i + 2).map((n) => (
              <a key={n} className="btn" href={`/portal/data/export?part=${n}`} download>⬇ {d.part.replace("{n}", String(n))}</a>
            ))}
          <a className="btn sm" href="/portal/data/export?format=json" download>{d.json}</a>
        </div>
        {parts > 1 && <p className="muted" style={{ margin: 0 }}>{d.parts.replace("{n}", String(parts))}</p>}
      </div>
      <div className="card stack">
        <RequestButton kind="data_delete" text={d.delText} label={d.del} done={d.delSent} />
      </div>
    </main>
  );
}
