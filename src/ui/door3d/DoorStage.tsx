import Link from "next/link";
import { doorCopy, doorMore, siteLocale, type DoorKind } from "@/config/door-copy";
import { FONTS_3D } from "./fonts";
import "./door3d.css";

/**
 * Sign-in, sign-up and invitation pages (redesign approved by Javad 2026-12-31 19:38, after studying Supabase, Stripe,
 * Google, Microsoft and NVIDIA): the form on the light side with the Client | Partner choice; on the dark side what the
 * place does and a short example of what waits inside. No stack picture: it meant nothing to a customer.
 */
export function DoorStage({ door, lang, title, sub, tabs = true, inSite = false, children }: {
  door: DoorKind; lang: string; title: string; sub?: string; tabs?: boolean; inSite?: boolean; children: React.ReactNode;
}) {
  const c = doorCopy(lang);
  const m = doorMore(lang);
  const s = c.scene[door];
  const pv = m.preview[door];
  const site = `/${siteLocale(lang)}`;
  const q = `?lang=${lang.slice(0, 2)}`; // sign-in pages keep the language the person is reading
  const doors = [
    { id: "client", href: `/portal/login${q}`, label: c.tabs.client },
    { id: "partner", href: `/partner/login${q}`, label: c.tabs.partner },
  ];
  // sign-up: the same choice, a company account here, partners apply on the partners page (Javad 2026-12-31)
  const signupDoors = [
    { id: "signup", href: `${site}/signup`, label: c.tabs.client },
    { id: "partner", href: `${site}/partners`, label: c.tabs.partner },
  ];
  const rtl = lang.startsWith("fa");
  return (
    <div className={`door3d d3-${door}${inSite ? " in-site" : ""}`} dir={rtl ? "rtl" : "ltr"}>
      <link rel="stylesheet" href={FONTS_3D} precedence="default" />
      <section className="d3-panel">
        {!inSite && <a className="d3-logo" href={site}><i />Legend Partner</a>}
        <div className="d3-panel-in">
          {/* sign in or create an account, always at the top so a new visitor never has to hunt (Javad 2026-12-31 23:49) */}
          <nav className="d3-mode" aria-label={`${c.signIn} / ${c.signUpShort}`}>
            {door === "signup"
              ? <><a href={`/portal/login${q}`}><small>{c.haveAccount}</small><b>{c.signIn}</b></a><span className="on" aria-current="page"><small>{c.newHere}</small><b>{c.signUpShort}</b></span></>
              : <><span className="on" aria-current="page"><small>{c.haveAccount}</small><b>{c.signIn}</b></span><a href={door === "partner" ? `${site}/partners` : `${site}/signup`}><small>{c.newHere}</small><b>{c.signUpShort}</b></a></>}
          </nav>
          {tabs && (
            <nav className="d3-tabs" aria-label="doors">
              {(door === "signup" ? signupDoors : doors).map((d) => (
                <Link key={d.id} href={d.href} className={d.id === door ? "on" : ""} aria-current={d.id === door ? "page" : undefined}>{d.label}</Link>
              ))}
            </nav>
          )}
          <h1>{title}</h1>
          {sub && <p className="d3-sub">{sub}</p>}
          {children}
          <p className="d3-trust"><i aria-hidden="true" />{m.trust}</p>
          <div className="d3-more">
            {door === "client" && <span>{c.newHere} <a href={`${site}/signup`}>{c.createAccount} <i className="d3-arr">→</i></a></span>}
            {door === "partner" && <span>{c.partnerAsk} <a href={`${site}/partners`}>{c.partnerJoin} <i className="d3-arr">→</i></a></span>}
            {door === "signup" && <span>{c.haveAccount} <a href={`/portal/login${q}`}>{c.signIn} <i className="d3-arr">→</i></a></span>}
            <div className="d3-foot">
              {!inSite && <a className="d3-back" href={site}><i className="d3-arr">←</i> {c.back}</a>}
              <span className="d3-small">
                <a href={`${site}/legal`}>{m.legal}</a>
                {(door === "client" || door === "partner") && <a href="/login">{c.teamLogin}</a>}
              </span>
            </div>
          </div>
        </div>
      </section>
      <aside className="d3-scene">
        <div className="d3-copy">
          <small>{s.kicker}</small>
          <h2>{s.head}</h2>
          <p>{s.line}</p>
        </div>
        {pv && (
          <div className="d3-preview" aria-label={m.example}>
            <div className="d3-pv-head"><span>{m.example}</span><b>{pv.title}</b></div>
            {pv.rows.map((r) => (
              <div key={r.t} className="d3-pv-row"><strong>{r.n}</strong><span>{r.t}</span></div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
