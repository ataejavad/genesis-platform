import { customCopy } from "@/config/custom-copy";
import { SOLUTION_GROUPS } from "@/config/site-structure";
import { liveOf } from "@/lib/catalog";
import { pick } from "@/mock/site";
import { getCatalog } from "@/server/catalog";
import { visitorIndustry } from "./country";
import { CustomIntake } from "./CustomSolution";
import "./custom.css";

/*
 * "A dedicated solution for your company" (Javad 2026-12-12): the block inside the transformation page (id "custom"),
 * and a short band at the end of the solutions page that links to it. Trades come from the industry rows.
 */

export async function CustomSection({ locale, from }: { locale: string; from: string }) {
  const c = customCopy(locale);
  const trades = liveOf(await getCatalog()).map((i) => ({ id: i.slug, label: pick(i.name, locale) }));
  const areas = SOLUTION_GROUPS.map((g) => ({ id: g.id, label: pick(g.name, locale) }));
  const mine = await visitorIndustry().catch(() => undefined);
  return (
    <div className="cs-wrap">
      <div>
        <span className="lp-eyebrow">{c.kicker}</span>
        <h2 className="big">{c.title}</h2>
        <p className="lede">{c.sub}</p>
        <ol className="cs-steps">
          {c.steps.map((s, i) => (
            <li key={s.t}><span className="n">0{i + 1}</span><div><b>{s.t}</b><span>{s.d}</span></div></li>
          ))}
        </ol>
        <div className="cs-scope">
          <div><h3>{c.take.title}</h3><ul className="yes">{c.take.items.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><h3>{c.notTake.title}</h3><ul className="no">{c.notTake.items.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
      </div>
      <div className="cs-side">
        <CustomIntake locale={locale} c={c} brand={process.env.SITE_NAME ?? "Legend Partner"} areas={areas} trades={trades} industry={mine?.slug} from={from} />
      </div>
    </div>
  );
}

/** End of the solutions page: the problem is not listed → the dedicated solution entry. */
export function CustomBand({ locale }: { locale: string }) {
  const c = customCopy(locale).market;
  return (
    <div className="cs-band">
      <div>
        <h2>{c.title}</h2>
        <p>{c.sub}</p>
      </div>
      <a className="lp-btn or" href={`/${locale}/transformation#custom`}>{c.cta} →</a>
    </div>
  );
}
