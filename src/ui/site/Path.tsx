import Link from "next/link";
import { PATH, PATH_RULES, pathCopy, type PathLevel } from "@/config/path";
import { pick } from "@/mock/site";
import "./path.css";

/*
 * The AI transformation path (Javad 2026-12-13): one table for the whole site. Desktop: levels as columns, the
 * measures as rows. Phones: one card per level. Same data either way (src/config/path.ts).
 */

type Row = { key: keyof Pick<PathLevel, "processes" | "depth" | "connected" | "owner" | "work" | "duration" | "exit" | "example" | "result">; strong?: boolean };

const ROWS: Row[] = [
  { key: "processes" },
  { key: "depth" },
  { key: "connected" },
  { key: "owner", strong: true },
  { key: "work" },
  { key: "duration" },
  { key: "exit", strong: true },
  { key: "example" },
  { key: "result" },
];

/** on phones these rows are always shown; the rest sit behind "more" */
const KEY = new Set<Row["key"]>(["processes", "owner", "duration", "exit"]);

export function PathTable({ locale, from = "path", rules = true }: { locale: string; from?: string; rules?: boolean }) {
  const p = pathCopy(locale);
  const checkup = `/${locale}/checkup?from=${from}`;
  const tag = (l: PathLevel) => (l.free ? <span className="pt-tag free">{p.free}</span> : l.recommended ? <span className="pt-tag rec">★ {p.recommended}</span> : null);
  const head = (l: PathLevel) => (
    <>
      <span className="lv">{l.level}</span>
      <b>{pick(l.name, locale)}</b>
      {tag(l)}
    </>
  );
  const cell = (l: PathLevel) => (r: Row) => <div key={r.key}><dt>{p[r.key]}</dt><dd className={r.strong ? "strong" : ""}>{pick(l[r.key], locale)}</dd></div>;
  const bar = (l: PathLevel) => (
    <div className="pt-share">
      <b className="num" dir="ltr">{l.share}</b>
      <div className="lp-bar"><i style={{ width: `${Math.max(l.bar, 2)}%` }} /></div>
    </div>
  );
  return (
    <div className="pt">
      {/* desktop table */}
      <div className="pt-scroll">
        <table className="pt-table">
          <thead>
            <tr>
              <th scope="col" className="corner" />
              {PATH.map((l) => <th key={l.id} scope="col" className={`${l.free ? "free" : ""} ${l.recommended ? "rec" : ""}`}>{head(l)}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr className="share">
              <th scope="row">{p.share}</th>
              {PATH.map((l) => <td key={l.id} className={l.recommended ? "rec" : ""}>{bar(l)}</td>)}
            </tr>
            {ROWS.map((r) => (
              <tr key={r.key} className={r.strong ? "strong" : ""}>
                <th scope="row">{p[r.key]}</th>
                {PATH.map((l) => <td key={l.id} className={l.recommended ? "rec" : ""}>{pick(l[r.key], locale)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* phone cards */}
      <ol className="pt-cards">
        {PATH.map((l) => (
          <li key={l.id} className={`${l.free ? "free" : ""} ${l.recommended ? "rec" : ""}`}>
            <div className="hd">{head(l)}</div>
            {bar(l)}
            <dl>{ROWS.filter((r) => KEY.has(r.key)).map(cell(l))}</dl>
            <details>
              <summary>{p.more}</summary>
              <dl>{ROWS.filter((r) => !KEY.has(r.key)).map(cell(l))}</dl>
            </details>
          </li>
        ))}
      </ol>

      <p className="pt-how">{p.how}</p>
      {rules && (
        <div className="pt-rules">
          <b>{p.rules}</b>
          <ol>{PATH_RULES.map((r, i) => <li key={i}><span className="n">{i + 1}</span>{pick(r, locale)}</li>)}</ol>
        </div>
      )}
      <div style={{ marginTop: 28 }}><Link className="lp-btn or" href={checkup}>{p.cta} →</Link></div>
    </div>
  );
}

/** Small version for the home, Persona and industry pages: six levels with their share bar, linking to the full table. */
export function PathStrip({ locale, more }: { locale: string; more?: string }) {
  const p = pathCopy(locale);
  return (
    <div className="pt-strip">
      <ol>
        {PATH.map((l) => (
          <li key={l.id} className={`${l.free ? "free" : ""} ${l.recommended ? "rec" : ""}`}>
            <div className="hd">{head2(l, locale)}{l.free ? <span className="pt-tag free">{p.free}</span> : l.recommended ? <span className="pt-tag rec">★ {p.recommended}</span> : null}</div>
            <div className="pt-share"><b className="num" dir="ltr">{l.share}</b><div className="lp-bar"><i style={{ width: `${Math.max(l.bar, 2)}%` }} /></div></div>
            <p>{pick(l.desc, locale)}</p>
            <small><b>{p.owner}:</b> {pick(l.owner, locale)}</small>
          </li>
        ))}
      </ol>
      <p className="pt-more"><Link href={`/${locale}/transformation#path`}>{more ?? p.title} →</Link></p>
    </div>
  );
}

const head2 = (l: PathLevel, locale: string) => <><span className="lv">{l.level}</span><b>{pick(l.name, locale)}</b></>;
