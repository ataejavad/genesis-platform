import Link from "next/link";
import { doorCopy, siteLocale, type DoorKind } from "@/config/door-copy";
import { FONTS_3D } from "./fonts";
import { Stack3D } from "./Stack3D";
import "./door3d.css";


/**
 * The 3D door (2026-12-31, same look as the 3D site): the company file as a stack of slabs on the dark side, the form on
 * the light side. Used by the client, partner and team sign-in, sign-up and the invitation page. The form itself stays
 * the one that already works; it only reports how far the visitor is (doorProgress / doorState) so the stack can follow.
 */
export function DoorStage({ door, lang, title, sub, tabs = true, inSite = false, children }: {
  door: DoorKind; lang: string; title: string; sub?: string; tabs?: boolean; inSite?: boolean; children: React.ReactNode;
}) {
  const c = doorCopy(lang);
  const s = c.scene[door];
  const site = `/${siteLocale(lang)}`;
  const doors = [
    { id: "client", href: "/portal/login", label: c.tabs.client },
    { id: "partner", href: "/partner/login", label: c.tabs.partner },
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
      <section className="d3-scene">
        {!inSite && <a className="d3-logo" href={site}><i />Legend Partner</a>}
        <div className="d3-canvas"><Stack3D start={door === "signup" ? 0 : 1} /></div>
        <div className="d3-copy">
          <small>{s.kicker}</small>
          <h2>{s.head}</h2>
          <p>{s.line}</p>
          <em>{c.hint}</em>
        </div>
      </section>
      <section className="d3-panel">
        <div className="d3-panel-in">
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
          <div className="d3-more">
            {door === "client" && <span>{c.newHere} <a href={`${site}/signup`}>{c.createAccount} <i className="d3-arr">→</i></a></span>}
            {door === "partner" && <span>{c.partnerAsk} <a href={`${site}/partners`}>{c.partnerJoin} <i className="d3-arr">→</i></a></span>}
            {door === "signup" && <span>{c.haveAccount} <a href="/portal/login">{c.signIn} <i className="d3-arr">→</i></a></span>}
            {!inSite && <a className="d3-back" href={site}><i className="d3-arr">←</i> {c.back}</a>}
            {(door === "client" || door === "partner") && <a className="d3-team" href="/login">{c.teamLogin}</a>}
          </div>
        </div>
      </section>
    </div>
  );
}
