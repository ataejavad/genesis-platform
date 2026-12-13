import Link from "next/link";
import type { SiteCopy } from "@/config/site-copy";
import { pick, products } from "@/mock/site";
import type { LockedReport, Report } from "@/server/checkup";
import { pathCopy } from "@/config/path";

const euro = (n: number, lang: string) => new Intl.NumberFormat(lang, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const num = (n: number, lang: string) => n.toLocaleString(lang, { maximumFractionDigits: 2 });

/** The check-up result, shared by the form, the chat and the report link. Solutions appear only when unlocked.
 *  only="problem" shows the size of the problem without the plan (the chat shows the plan in its own message). */
export function CheckupReport({ report, c, locale, compact, only }: { report: LockedReport | Report; c: SiteCopy["checkup"]; locale: string; compact?: boolean; only?: "plan" | "problem" }) {
  const lang = locale.slice(0, 2);
  const full = "solution" in (report.leaks[0] ?? {}) ? (report as Report) : null;
  const top = full?.leaks[0];
  const product = (slug: string) => products.find((p) => p.slug === slug);
  return (
    <div className="stack checkup-report" style={{ gap: 12 }}>
      {only !== "plan" && <>
      <div className="card stat">
        <div className="label">{c.total}</div>
        <div className="value num">{euro(report.total, lang)}</div>
        {report.payrollPct !== null && <div className="delta muted">{c.payroll.replace("{p}", num(report.payrollPct, lang))}</div>}
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>{c.leaks}</h3>
        <div className="list">
          {report.leaks.map((l) => (
            <div key={l.id} className="item" style={{ alignItems: "flex-start" }}>
              <div className="grow">
                <b>{l.title}</b> <span className="badge warn">{euro(l.amount, lang)}</span>
                <div className="muted small">{l.why}</div>
                {!compact && (
                  <details className="small">
                    <summary>{c.how}</summary>
                    <span className="ltr">{l.factors.map((f) => num(f.value, lang)).join(" × ")} = {euro(l.amount, lang)}</span>
                    <ul>{l.factors.map((f) => <li key={f.label}>{num(f.value, lang)}: {f.label}</li>)}</ul>
                  </details>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="muted small">{c.basis}</p>
      </div>
      {report.automation && <Automation a={report.automation} locale={locale} />}
      {report.deadlines.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>⏰ {c.deadlines}</h3>
          <ul>{report.deadlines.map((d) => <li key={d.id}><Link href={d.url}>{d.date ? <b>{d.date} </b> : null}{d.title}</Link></li>)}</ul>
        </div>
      )}
      </>}
      {full && top && only !== "problem" && (
        <div className="card hook">
          <h3 style={{ marginTop: 0 }}>✦ {c.plan}</h3>
          <p>
            {full.advice ??
              c.summary
                .replace("{top}", top.title)
                .replace("{amount}", euro(top.amount, lang))
                .replace("{solution}", product(top.solution) ? pick(product(top.solution)!.name, locale) : top.solution)
                .replace("{x}", num(top.payback ?? 0, lang))}
          </p>
          <div className="list">
            {full.leaks.map((l, i) => {
              const p = product(l.solution);
              return (
                <div key={l.id} className="item">
                  <span className="badge">{i + 1}</span>
                  <div className="grow">
                    <b>{p ? `${p.icon} ${pick(p.name, locale)}` : l.solution}</b>
                    {p && <div className="small">{pick(p.outcome, locale)}</div>}
                    <div className="muted small">
                      {l.priceMonth !== null && c.from.replace("{p}", String(l.priceMonth))}
                      {l.payback !== null && ` · ${c.payback.replace("{x}", num(l.payback, lang))}`}
                    </div>
                  </div>
                  <Link className="btn sm" href={`/${locale}/market/${l.solution}?industry=${full.industry}&country=${full.country.toLowerCase()}`}>{c.details}</Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Automation score of the AI transformation path (Javad 2026-12-13): today's level, the next one and where to start. */
function Automation({ a, locale }: { a: NonNullable<Report["automation"]>; locale: string }) {
  const p = pathCopy(locale);
  return (
    <div className="card">
      <div className="row" style={{ alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h3 style={{ margin: 0 }}>{p.scoreTitle}</h3>
        <span className="spacer" />
        <b className="num" style={{ fontSize: 30 }}>{a.score}%</b>
      </div>
      <p className="muted small" style={{ margin: "4px 0 10px" }}>{p.scoreSub}</p>
      <div className="lp-bar" style={{ height: 8, background: "var(--line)" }}><i style={{ width: `${Math.max(a.score, 2)}%` }} /></div>
      <p style={{ margin: "12px 0 0" }}>
        <b>{p.scoreLevel}:</b> {a.level} · {a.levelName}
        {a.next && <span className="muted"> · {(a.next.more > 0 ? p.scoreNext : p.scoreNextOnly).replace("{level}", `${a.next.level} ${a.next.name}`).replace("{n}", String(a.next.more))}</span>}
      </p>
      {a.start.length > 0 && <p className="small" style={{ margin: "8px 0 0" }}><b>{p.scoreTop}:</b> {a.start.join(" · ")}</p>}
      <p className="muted small" style={{ margin: "8px 0 0" }}>{p.scoreBasis} <Link href={`/${locale}/transformation#path`}>{p.title.split(":")[0]} →</Link></p>
    </div>
  );
}
