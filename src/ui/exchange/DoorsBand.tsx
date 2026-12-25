import { exchangeCopy } from "@/config/exchange-copy";
import { TwoDoors } from "./TwoDoors";

/** Home band (Javad 2026-12-25): the two doors, with the five steps from chat to deal beside the chat. */
export function DoorsBand({ locale, country, brand }: { locale: string; country: string; brand: string }) {
  const lang = locale.slice(0, 2);
  const c = exchangeCopy(lang);
  return (
    <section className="lp-sec dark xd-band" id="two-doors">
      <div className="lp-wrap xd-band-grid">
        <div>
          <h2 className="big">{c.title}</h2>
          <p className="lead">{c.sub}</p>
          <ol className="xd-steps">
            {c.steps.map((s, i) => <li key={s}><span>{String(i + 1).padStart(2, "0")}</span>{s}</li>)}
          </ol>
        </div>
        <TwoDoors lang={lang} mode="site" locale={locale} country={country} brand={brand} matchesHref="/portal/matches" />
      </div>
    </section>
  );
}
