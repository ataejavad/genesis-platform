import { languageName, regionName, tradeCopy } from "@/config/trade-copy";
import type { TradePage as Page, TradeVersion } from "@/server/trades";
import { siteLocaleOf } from "@/server/trades";
import { Art } from "./art";
import { FollowForm } from "./FollowForm";
import { NewsFilter } from "./NewsFilter";
import { TradeMotion, type MotionData } from "./TradeMotion";
import { propsFor } from "@/config/scene-props";

/*
 * The one industry template (Javad 2026-12-27): every word is server-rendered from the trade pack, the culture profile
 * and the country research, so search engines and AI assistants read the whole page; TradeMotion draws the 3D and the
 * scroll effects on top after load. Nothing here names a trade or a country.
 */

export type CommunityItem = { kind: "need" | "offer"; title: string; areaName: string };
type Props = { page: Page; brand: string; consent: string; consentNeeded: string; error: string; ok: string; community?: CommunityItem[] };

const hh = (t: string) => t;
const hours = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60;
const fmtDate = (d: string, lang: string, country: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(`${lang}-${country}`, { day: "numeric", month: "short", year: "numeric" });

function Sources({ list, label }: { list: { name: string; url: string }[]; label: string }) {
  if (!list.length) return null;
  return (
    <div className="src">
      {label}:{" "}
      {list.map((s, i) => (
        <span key={s.url + i}>
          {i ? " · " : ""}
          <a href={s.url} target="_blank" rel="noopener">{s.name}</a>
        </span>
      ))}
    </div>
  );
}

function painParts(text: string) {
  const m = /^(.+?[.!?])\s+(.+)$/.exec(text);
  return m ? [m[1], m[2]] : [text, ""];
}

function clockSvg(times: number[]) {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <line key={i} x1={100 + Math.sin(a) * 84} y1={100 - Math.cos(a) * 84} x2={100 + Math.sin(a) * 90} y2={100 - Math.cos(a) * 90} style={{ stroke: "#111318", strokeWidth: 1.5 }} />;
  });
  return (
    <svg viewBox="0 0 200 200" id="clk" aria-hidden="true">
      <circle cx="100" cy="100" r="92" style={{ fill: "none", stroke: "rgba(17,19,24,.12)", strokeWidth: 1.5 }} />
      {ticks}
      {times.map((t, i) => {
        const a = ((t % 12) / 12) * Math.PI * 2;
        return <circle key={i} className="mk" cx={100 + Math.sin(a) * 92} cy={100 - Math.cos(a) * 92} r="4" style={{ fill: "#f4f1ea", stroke: "#ff5a1f", strokeWidth: 1.5 }} />;
      })}
      <path id="arc" style={{ fill: "none", stroke: "#ff5a1f", strokeWidth: 3, strokeLinecap: "round" }} />
      <line id="hand" x1="100" y1="18" x2="100" y2="34" style={{ stroke: "#111318", strokeWidth: 3, strokeLinecap: "round" }} />
    </svg>
  );
}

function Switcher({ page, versions }: { page: Page; versions: TradeVersion[] }) {
  const t = tradeCopy(page.lang);
  const countries = [...new Set(versions.map((v) => v.country))];
  const here = `${regionName(page.country, page.lang)} · ${languageName(page.lang)}`;
  return (
    <>
      <button className="loc" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="lpop">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>
        <b>{here}</b>
        <small>▼</small>
      </button>
      <div id="lpop" role="dialog" aria-label={`${t.bar.country} · ${t.bar.language}`}>
        <div className="cols2">
          <div>
            <h6>{t.bar.country}</h6>
            {countries.map((c) => (
              <button key={c} type="button" data-c={c} className={c === page.country ? "on" : ""}>
                {regionName(c, page.lang)}
                <em>{versions.some((v) => v.country === c && v.ready) ? t.bar.ready : t.bar.coming}</em>
              </button>
            ))}
          </div>
          <div>
            <h6>{t.bar.language}</h6>
            {versions.map((v) => (
              <a key={v.path} className={`lg${v.ready ? " ready" : ""}${v.country === page.country && v.lang === page.lang ? " on" : ""}`} data-c={v.country} data-l={v.lang} hrefLang={`${v.lang}-${v.country}`} href={page.view === "news" ? v.newsPath : v.path} style={{ display: v.country === page.country ? "flex" : "none" }}>
                {languageName(v.lang)}
                <em>{v.ready ? t.bar.ready : t.bar.coming}</em>
              </a>
            ))}
          </div>
        </div>
        <div className="addr">{t.bar.address}: <code>{page.view === "news" ? page.version.newsPath : page.version.path}</code></div>
      </div>
    </>
  );
}

function Chrome({ page, children }: { page: Page; children: React.ReactNode }) {
  const t = tradeCopy(page.lang);
  const p = page.pack;
  const site = `/${siteLocaleOf(page.lang)}`;
  const onPage = page.view === "page";
  const segHref = (i: number) => `${page.version.path}?seg=${p.segments[i].key}`;
  return (
    <>
      <header className="th">
        <a className="logo" href={site} style={{ textDecoration: "none", color: "inherit" }}><i />Legend Partner</a>
        <nav aria-label={t.menu.home}>
          <a href={`${site}/industries`}>{t.menu.industries}</a>
          <a href={`${site}/services`}>{t.menu.services}</a>
          <a href={`${site}/media`}>{t.menu.insights}</a>
          <a href={`${site}/about`}>{t.menu.about}</a>
        </nav>
        <div className="rt">
          <button className="btn" id="snd" type="button" aria-pressed="false"><b />{t.sound}</button>
          <a className="btn cta" href={`${site}/checkup?industry=${page.industry}&from=trade-${page.country.toLowerCase()}`}>{t.menu.check}</a>
        </div>
      </header>
      <div id="ibar">
        <div className="r1">
          <a className="back" href={`${site}/industries`}>{t.bar.all}</a>
          <button className="ttl" type="button">{p.name}<small>▼</small></button>
          <nav className="items" aria-label={p.name}>
            <a className="mback" style={{ display: "none" }} href={`${site}/industries`}>{t.bar.all}</a>
            {p.segments.map((s, i) => (
              <a key={s.key} href={segHref(i)} data-seg={i}>{s.name}</a>
            ))}
            <a href={`${page.version.path}#s6`}>{t.bar.buyers}</a>
            <a href={page.version.newsPath} className={onPage ? "" : "on"}>{t.bar.news}</a>
          </nav>
          <Switcher page={page} versions={page.versions} />
        </div>
        {onPage && (
          <nav className="r2" aria-label={t.bar.jump[0]}>
            {["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"].map((id, i) => (
              <a key={id} href={`#${id}`} data-j={id}>{t.bar.jump[i]}</a>
            ))}
          </nav>
        )}
      </div>
      <div id="lbanner"><span /><a href="#">{t.sw.switch}</a><button type="button">{t.sw.stay}</button></div>
      <div id="ltoast" role="status" />
      {children}
      <footer className="tf">
        <span>© {new Date().getFullYear()} Legend Partner · {t.footer}</span>
        {!page.version.indexable && <span>{page.preview ? t.preview : t.notIndexed}</span>}
        <span><a href={`${site}/legal`}>Legal</a></span>
      </footer>
    </>
  );
}

export function TradeNews({ page, consent, consentNeeded, error, ok }: Props) {
  const t = tradeCopy(page.lang);
  const p = page.pack;
  const country = regionName(page.country, page.lang);
  const news = page.doc?.news ?? [];
  const tags = [...new Set(news.map((n) => n.tag).filter(Boolean))] as string[];
  return (
    <Chrome page={page}>
      <main>
        <section className="nh">
          <div className="kick">{p.name} · {country}</div>
          <h1>{p.news.title}</h1>
          <p>{t.newsPage.lede}</p>
          <p><a href={page.version.path} style={{ color: "#ff5a1f" }}>{t.newsPage.back}</a></p>
        </section>
        <section className="nlist">
          {news.length ? (
            <>
              {tags.length > 1 && <NewsFilter tags={tags} all={t.bar.news} />}
              {news.map((n) => (
                <article className="nrow" key={n.url} data-tag={n.tag ?? ""}>
                  <div className="d"><time dateTime={n.date}>{fmtDate(n.date, page.lang, page.country)}</time><br />{n.publisher}{n.tag ? ` · ${n.tag}` : ""}</div>
                  <div>
                    <h2>{n.title}</h2>
                    {n.summary && <p>{n.summary}</p>}
                    <div className="tk"><b>{p.news.takeaway}</b>{n.takeaway}</div>
                    <div className="src" style={{ marginTop: 8 }}><a href={n.url} target="_blank" rel="noopener">{t.read.replace("{s}", n.publisher)}</a></div>
                  </div>
                </article>
              ))}
            </>
          ) : (
            <p className="cnote">{t.newsPage.none}</p>
          )}
          <FollowForm title={p.news.follow} text={p.news.followText.replace("{country}", country)} lang={page.lang} siteLocale={siteLocaleOf(page.lang)} industry={page.industry} country={page.country} consent={consent} consentNeeded={consentNeeded} error={error} ok={ok} />
        </section>
      </main>
    </Chrome>
  );
}

export function TradePage({ page, consent, consentNeeded, error, ok, community }: Props) {
  const t = tradeCopy(page.lang);
  const p = page.pack;
  const doc = page.doc;
  const country = regionName(page.country, page.lang);
  const fill = (s: string) => s.replace(/\{country\}/g, country);
  const researching = fill(t.researching.replace("{c}", "{country}"));
  const site = `/${siteLocaleOf(page.lang)}`;
  const ex = p.example;
  const hook = doc?.hook;
  // obligations already in force first, then by date; each shows who it is for (the check's own answer labels)
  const deadlines = [...(doc?.deadlines ?? [])].sort((a, b) => (a.date ?? "0000").localeCompare(b.date ?? "0000"));
  const tagLabel = new Map((hook?.questions ?? []).filter((q) => q.multi).flatMap((q) => q.options.filter((o) => o.tag).map((o) => [o.tag, o.label] as const)));
  const motion: MotionData = {
    lang: page.lang,
    locale: `${page.lang}-${page.country}`,
    scene: p.scene,
    // the trade's own objects per stage for the opening scene: the writer's choice, else from the stage names
    segments: p.segments.map((s) => ({ key: s.key, stages: s.stages, props: propsFor(s.stages, s.props) })),
    columns: p.levels.columns,
    board: p.levels.items.map((l) => l.cards),
    levelIds: ["L0", "L1", "L2", "L3", "L4", "L5"],
    times: p.day.moments.map((m) => hours(m.time)),
    deadlines: (doc?.deadlines ?? []).map((d) => ({ id: d.id, tags: d.tags, title: d.title, offer: d.offer })),
    exampleTags: ex?.tags ?? [],
    calc: p.check.calc.defaults,
    incentive: hook?.calc ? { when: hook.calc.when, bands: hook.calc.bands, taxRate: hook.calc.taxRate } : null,
    here: { c: page.country, l: page.lang },
    versions: page.versions.map((v) => ({ c: v.country, l: v.lang, path: page.view === "news" ? v.newsPath : v.path, ready: v.ready })),
    names: Object.fromEntries([...new Set(page.versions.map((v) => v.country))].map((c) => [c, regionName(c, page.lang)])),
    langNames: Object.fromEntries([...new Set(page.versions.map((v) => v.lang))].map((l) => [l, languageName(l)])),
    sw: t.sw,
    tapWhat: t.tapWhat,
  };
  return (
    <Chrome page={page}>
      <div id="rail" aria-hidden="true" />
      {ex && (
        <>
          <div id="who" role="group" aria-label={t.viewing}><span>{t.viewing}</span><button type="button" data-v="0" className="on">{ex.any}</button><button type="button" data-v="1">{ex.label}</button></div>
          <div id="whoinfo">{ex.info}</div>
        </>
      )}
      <main>
        <section id="s1" data-bg="#0b0c0f" data-fg="#f3f1ec" data-name={t.bar.jump[0]}>
          <div className="sticky">
            <canvas id="sparks" aria-hidden="true" />
            <div className="s1t">
              <div className="kick">{p.name} · <span className="cyn">{country}</span> · <span className="it">{p.kicker}</span></div>
              <h1 id="h1">{p.hero.h1.split(" ").flatMap((w, i) => [i ? " " : "", <span key={i}>{w}</span>])}</h1>
              <p id="s1p">{p.hero.lede}</p>
              {ex && <p className="pzbox" id="s1pz">{ex.hero}<span className="pzt">{t.forYou}</span></p>}
              <div className="chips seg" id="seg" style={{ marginTop: 26 }}>
                {p.segments.map((s, i) => <button key={s.key} type="button" data-i={i} className={i ? "" : "on"}>{s.name}</button>)}
              </div>
            </div>
            <canvas id="part" aria-hidden="true" />
            <div className="stage" id="stage" aria-hidden="true"><b id="stn">1</b><span id="stl">{p.segments[0].stages[0]}</span></div>
            {p.segments.map((s, i) => (
              <div className="quote qset" key={s.key} data-seg={i} style={i ? { display: "none" } : undefined}>
                <div className="qh">{s.quoteTitle}</div>
                <div className="qs">{s.part}</div>
                {s.lines.map((l, k) => <div className="ql" key={k}><b>{l.label}</b><span>{l.value}</span></div>)}
                <div className="qf"><span>{s.quoteFoot}</span></div>
              </div>
            ))}
            <div className="s1hint">{p.hero.hint}</div>
          </div>
        </section>

        <section id="s2" data-bg="#f4f1ea" data-fg="#111318" data-name={t.bar.jump[1]}>
          <div className="sticky">
            <div>
              <div className="kick">{p.problem.kicker}</div>
              <h2>{p.problem.title}</h2>
              {doc?.pains.length ? (
                <div className="pains" id="pains">
                  {doc.pains.map((x, i) => {
                    const [b, rest] = painParts(x.text);
                    return (
                      <div className="pain" key={i}>
                        <b>{b}</b>
                        <span>{rest}</span>
                        <Sources list={x.sources} label={t.source} />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="cnote">{researching}</p>
              )}
            </div>
            <div className="pile" id="pile" aria-hidden="true">
              {p.problem.cards.map((r, i) => (
                <div className="rdo" key={i}><b>{r.title}</b>{r.detail}<br /><i className={r.late ? "late" : ""}>{r.status}</i></div>
              ))}
            </div>
          </div>
        </section>

        <section id="s3" data-bg="#0d1017" data-fg="#f3f1ec" data-name={t.bar.jump[2]}>
          <div className="sticky">
            <div className="lvl" id="lvl">
              <div className="kick">{p.levels.kicker}</div>
              {p.levels.items.map((l, i) => (
                <div className={`lv${i ? "" : " on"}`} key={i} data-lv={i} data-note={l.note}>
                  <div className="pnum">L{i}</div>
                  <h3>{l.name}</h3>
                  <p>{l.shop}</p>
                  <p className="you">{l.you}</p>
                  {ex && <div className="pzbox">{ex.levels[i]}<span className="pzt">{t.forYou}</span></div>}
                </div>
              ))}
              <div className="dots" aria-hidden="true">{p.levels.items.map((_, i) => <i key={i} className={i ? "" : "on"} />)}</div>
            </div>
            <div className="board" id="boardw" aria-hidden="true">
              <div className="bh"><span>{p.levels.board}</span><span id="blv">L0</span></div>
              <div className="cols" id="cols">
                {p.levels.columns.map((c, k) => (
                  <div className="col" key={k}><h5>{c}</h5>{p.levels.items[0].cards[k].map((j, n) => <div key={n} className={`job ${j.state}`}><b>{j.t}</b><span>{j.s ?? ""}</span></div>)}</div>
                ))}
              </div>
              <div className="bnote" id="bnote">{p.levels.items[0].note}</div>
            </div>
          </div>
        </section>

        <section id="s4" data-bg="#f4f1ea" data-fg="#111318" data-name={t.bar.jump[3]}>
          <div className="sticky">
            <div>
              <div className="kick">{p.day.kicker}</div>
              <div className="clock">{clockSvg(motion.times)}<div className="t"><b id="ctime">{hh(p.day.moments[0].time)}</b><span id="cday">{p.day.dayName}</span></div></div>
            </div>
            <div className="moment" id="moment">
              {p.day.moments.map((m, i) => {
                const away = !!m.country && m.country !== page.country;
                return (
                  <article className={`mcard${i ? "" : " on"}${away ? " away" : ""}`} key={i}>
                    <Art k={m.art} />
                    <div className="mt">{m.time} · {m.service.label}</div>
                    <h3>{m.title}{m.only && <span className="only">{m.only}</span>}</h3>
                    <p className="scene">{m.scene}</p>
                    <p className="how"><b>{t.inYour}:</b> {m.how}</p>
                    <div className="v3">
                      <div><h5>{t.money}</h5><p>{m.money}</p></div>
                      <div><h5>{t.putIn}</h5><p>{m.putIn}<br /><b>{t.fee}:</b> {m.fee}</p></div>
                      <div><h5>{t.back}</h5><p>{m.back}</p></div>
                    </div>
                    {away && <p className="cnote awaynote">{researching}</p>}
                    {!away && <Sources list={m.sources} label={t.source} />}
                    {ex?.day[i] && <div className="pzbox">{ex.day[i]}<span className="pzt">{t.forYou}</span></div>}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="s5" data-bg="#0b0c0f" data-fg="#f3f1ec" data-name={t.bar.jump[4]} className={doc?.deadlines.length ? "" : "short"}>
          <div className={doc?.deadlines.length ? "sticky" : ""} style={doc?.deadlines.length ? undefined : { padding: "14svh clamp(20px,8vw,140px)" }}>
            <div className="s5h"><div className="kick">{t.bar.jump[4]} · <span className="cyn">{country}</span></div><h2>{p.rules.title}</h2></div>
            {doc?.deadlines.length ? (
              <div className="tl" id="tl">
                {deadlines.map((d) => (
                  <article className={`dl${d.date ? "" : " live"}`} key={d.id} data-tags={d.tags.join(" ")}>
                    <div className="when">{d.when ?? (d.date ? fmtDate(d.date, page.lang, page.country) : "")}</div>
                    {d.tags.filter((x) => tagLabel.has(x)).map((x) => <span className="tag" key={x}>{tagLabel.get(x)}</span>)}
                    <h3>{d.title}</h3>
                    <p>{d.what}</p>
                    <p className="we">{d.offer}</p>
                    <Sources list={d.sources} label={t.sources} />
                  </article>
                ))}
              </div>
            ) : (
              <p className="cnote" style={{ marginLeft: "clamp(20px,8vw,140px)" }}>{researching}</p>
            )}
          </div>
        </section>

        <section id="s6" data-bg="#efebe2" data-fg="#111318" data-name={t.bar.jump[5]}>
          <div className="hd6"><div className="kick">{p.lanes.kicker}</div><h2>{p.lanes.title}</h2>{page.market.buyers.length + page.market.suppliers.length ? <p className="lede">{p.lanes.lede}</p> : null}</div>
          {page.market.buyers.length + page.market.suppliers.length ? (
            <div className="lanes">
              {[page.market.buyers, page.market.suppliers].map((list, k) => (
                <div className={`lane${k ? " sup" : ""}`} id={`ln${k + 1}`} key={k}>
                  {[0, 1, 2].flatMap((copy) =>
                    list.map((x, i) => (
                      <a className="it6" href={x.url} key={`${copy}-${i}`} aria-hidden={copy ? "true" : undefined} tabIndex={copy ? -1 : undefined}><small>{k ? t.market.supplier : t.market.buyer} · {x.who}</small><b>{x.what}</b></a>
                    )),
                  )}
                </div>
              ))}
            </div>
          ) : (
            // no invented listings (Javad's rule): until a company of this trade posts, the section invites the first one
            <div className="mkempty">
              <p>{t.market.empty}</p>
              <div className="mkbtns">
                <a className="btn" href={`${site}/marketplace?tab=demand`}>{t.market.need}</a>
                <a className="btn ghost" href={`${site}/marketplace?tab=supply`}>{t.market.offer}</a>
              </div>
            </div>
          )}
        </section>

        <section id="s7" data-bg="#f4f1ea" data-fg="#111318" data-name={t.bar.jump[6]}>
          <div className="todayh">
            <div><div className="kick">{p.news.kicker}{doc ? ` · ${t.updated.replace("{d}", fmtDate(doc.researchedAt, page.lang, page.country))}` : ""}</div><h2>{p.news.title}</h2></div>
            <a className="btn" href={page.version.newsPath}>{p.news.all}</a>
          </div>
          {doc?.news.length ? (
            <>
              <div className="ticker" aria-hidden="true"><div className="tk-in" id="tkr">{[0, 1].flatMap((c) => doc.news.slice(0, 5).map((n, i) => <span key={`${c}-${i}`}><b>{fmtDate(n.date, page.lang, page.country)}</b>{n.title}</span>))}</div></div>
              <div className="news">
                {doc.news.slice(0, 3).map((n) => (
                  <article className="nw" key={n.url}>
                    <div className="d"><time dateTime={n.date}>{fmtDate(n.date, page.lang, page.country)}</time> · {n.publisher}{n.tag ? ` · ${n.tag}` : ""}</div>
                    <h3>{n.title}</h3>
                    {n.summary && <p>{n.summary}</p>}
                    <div className="tk"><b>{p.news.takeaway}</b>{n.takeaway}</div>
                    <div className="src" style={{ marginTop: 8 }}><a href={n.url} target="_blank" rel="noopener">{t.read.replace("{s}", n.publisher)}</a></div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p className="cnote">{researching}</p>
          )}
          <FollowForm title={p.news.follow} text={fill(p.news.followText)} lang={page.lang} siteLocale={siteLocaleOf(page.lang)} industry={page.industry} country={page.country} consent={consent} consentNeeded={consentNeeded} error={error} ok={ok} />
        </section>

        <section id="s8" data-bg="#0b0c0f" data-fg="#f3f1ec" data-name={t.bar.jump[7]}>
          <div className="kick">{p.check.kicker}</div>
          <h2>{p.check.title}</h2>
          <p className="lede">{p.check.lede}</p>
          {hook?.questions.map((q) => (
            <div className="q" key={q.id}>
              <h4>{q.label}</h4>
              <div className="chips" data-q={q.id} data-multi={q.multi ? "1" : "0"}>
                {q.options.map((o, i) => <button key={i} type="button" data-tag={o.tag}>{o.label}</button>)}
              </div>
            </div>
          ))}
          <div className="out">
            <div className="ob"><h4>{t.apply}</h4><ul id="apply"><li>{hook ? t.tapWhat : researching}</li></ul></div>
            <div className="ob calc">
              <h4>{p.check.calc.title}</h4>
              <label>{p.check.calc.requests} <output id="o_q" /><input type="range" id="c_q" min="5" max="300" defaultValue={p.check.calc.defaults.requests} /></label>
              <label>{p.check.calc.win} <output id="o_w" /><input type="range" id="c_w" min="5" max="80" defaultValue={p.check.calc.defaults.win} /></label>
              <label>{p.check.calc.value} <output id="o_v" /><input type="range" id="c_v" min="200" max="80000" step="100" defaultValue={p.check.calc.defaults.value} /></label>
              <label>{p.check.calc.recover} <output id="o_b" /><input type="range" id="c_b" min="1" max="20" defaultValue={p.check.calc.defaults.recover} /></label>
              <div className="res"><div><b id="r_o" /><span>{p.check.calc.orders}</span></div><div><b id="r_e" /><span>{p.check.calc.revenue}</span></div></div>
              {hook?.calc && (
                <div id="ipc" style={{ marginTop: 18, borderTop: "1px solid rgba(255,255,255,.1)", paddingTop: 14 }}>
                  <label>{hook.calc.label} <output id="o_m" /><input type="range" id="c_m" min="50000" max="5000000" step="10000" defaultValue={400000} /></label>
                  <div className="res"><div><b id="r_d" /><span>{hook.calc.result}</span></div><div><b id="r_s" /><span>{t.incentiveNote}</span></div></div>
                </div>
              )}
            </div>
          </div>
          <div className="end8"><a className="btn" href={`${site}/checkup?industry=${page.industry}&from=trade-${page.country.toLowerCase()}`}>{p.check.cta}</a><span style={{ color: "#c4c8cf" }}>{p.check.ctaNote}</span></div>
        </section>

        <section className="comm" id="community" data-bg="#111318" data-fg="#f3f1ec" data-name={t.community.kicker}>
          <div className="wk">{t.community.kicker}</div>
          <h2>{t.community.title}</h2>
          <p className="lede">{t.community.lede}</p>
          <div className="cgrid">
            <div className="cc">
              <b>{t.community.listed.replace("{country}", country)}</b>
              {community?.length ? (
                <ul>{community.slice(0, 4).map((x, i) => <li key={i}><small>{x.kind === "need" ? t.community.need : t.community.offer}{x.areaName ? ` · ${x.areaName}` : ""}</small>{x.title}</li>)}</ul>
              ) : (
                <span>{t.community.none}</span>
              )}
              <a href={`${site}/marketplace#listings`}>{t.community.board}</a>
            </div>
            <div className="cc"><b>{t.community.partner.b}</b><span>{t.community.partner.s}</span><a href={`${site}/partners`}>{t.community.partner.cta}</a></div>
            <div className="cc"><b>{t.community.follow.b}</b><span>{t.community.follow.s}</span><a href={page.version.newsPath}>{t.community.follow.cta}</a></div>
          </div>
        </section>

        <section className="ways" data-bg="#f4f1ea" data-fg="#111318" data-name={t.ways.kicker}>
          <div className="wk">{t.ways.kicker}</div>
          <h2>{t.ways.title}</h2>
          <div className="wgrid">
            {t.ways.items.map((w, i) => (
              <a key={i} href={`${site}/${["services", "packages", "transformation", "consulting"][i]}`}><b>{w.b}</b><i>{w.i}</i><span>{w.s}</span><em>{t.ways.open}</em></a>
            ))}
          </div>
        </section>
      </main>
      <TradeMotion data={motion} />
    </Chrome>
  );
}
