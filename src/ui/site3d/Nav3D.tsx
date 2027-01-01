import { nav3dCopy, type NavGroup, type NavItem } from "@/config/nav3d-copy";
import type { Locale } from "@/config/locales";
import { LanguageSwitcher } from "@/ui/site/Language";
import { RollWords } from "@/ui/shared/RollWords";
import "./nav3d.css";

export type NavSite = { name: string; href: string; live: boolean };

/**
 * Header of the 3D site: small top row (Insights, Future research, About, Investors, Partners, language, sign-in) and the
 * main row with three grouped menus (Javad 2026-12-27, grouped like nvidia.com). Plain links: every 3D page loads fresh.
 */

export function Nav3D({ locale, sites, cur, signedIn = null, known = null }: { locale: Locale; sites: NavSite[]; cur?: "products" | "solutions" | "industries"; signedIn?: "client" | "partner" | "team" | null; known?: "client" | "partner" | null }) {
  const n = nav3dCopy(locale);
  const home = `/${locale}`;
  const lq = `?lang=${locale.slice(0, 2)}`; // sign-in opens in the language being read
  // account button (Javad 2027-01-01): signed in → straight to their own dashboard; otherwise the rolling Sign up / Sign in
  // label, opening sign-in for a browser that has signed in before and the sign-up page for everyone else
  const acct = signedIn
    ? { href: { client: "/portal", partner: "/partner", team: "/cockpit" }[signedIn], label: <>{n.util.dashboard} →</> }
    : { href: known === "client" ? `/portal/login${lq}` : known === "partner" ? `/partner/login${lq}` : `${home}/signup`, label: <RollWords words={[n.util.signUp, n.util.signIn]} /> };
  const to = (x: NavItem) => (x.to.startsWith("//") ? x.to.slice(1) : `${home}${x.to}`);
  const ind: NavGroup[] = [
    { g: n.ind.g, items: sites.map((x) => ({ t: x.name, s: x.live ? n.ind.live : n.ind.soon, to: `//${x.href}`.replace("///", "//") })) },
  ];
  const mega = (groups: NavGroup[], intro: [string, string], foot?: NavItem[]) => (
    <div className="mega">
      <div className="mi-in">
        <div className="mintro"><b>{intro[0]}</b><span>{intro[1]}</span>{foot && <div className="mfoot">{foot.map((x) => <a key={x.to} href={to(x)}>{x.t} →</a>)}</div>}</div>
        {groups.map((g) => {
          // a long single list (industries) flows into up to four columns so the panel never shows one thin list
          // beside empty space; few items keep a narrow panel (Javad 2026-12-31 22:25)
          const cols = groups.length === 1 ? Math.min(4, Math.max(1, Math.ceil(g.items.length / 3))) : 1;
          return (
            <div className={cols > 1 ? "mc wide" : "mc"} key={g.g} style={cols > 1 ? { ["--cols" as string]: cols } : undefined}>
              <h6>{g.g}</h6>
              <div className="ml">{g.items.map((x) => <a key={x.t + x.to} href={to(x)}><b>{x.t}</b><span>{x.s}</span></a>)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
  const top = [
    { k: "products", label: n.products, href: `${home}/persona`, groups: n.prod, intro: n.intro.products },
    { k: "solutions", label: n.solutions, href: `${home}/transformation`, groups: n.sol, intro: n.intro.solutions },
    { k: "industries", label: n.industries, href: `${home}/industries`, groups: ind, intro: n.intro.industries },
  ] as const;
  return (
    <>
      <header className="h3d">
        <div className="util">
          <a href={`${home}/media`}>{n.util.insights}</a>
          <a href={`${home}/media/future`}>{n.util.future}</a>
          <a href={`${home}/about`}>{n.util.about}</a>
          <a href={`${home}/investors`}>{n.util.investors}</a>
          <a href={`${home}/partners`}>{n.util.partners}</a>
          <span className="sep" />
          <LanguageSwitcher locale={locale} />
          <span className="acct">
            {/* one button on the desktop too, label rolling sign up / sign in; the page it opens offers both (Javad 23:53) */}
            <a className="ab up rollbtn" href={acct.href}>{acct.label}</a>
          </span>
        </div>
        <div className="mainrow">
          <a className="lg3" href={home}><i />Legend Partner</a>
          <nav className="nv" aria-label="main">
            {top.map((t) => (
              <div className="mi" key={t.k}>
                <a className={`top${cur === t.k ? " cur" : ""}`} href={t.href}>{t.label}<small>▼</small></a>
                {mega(t.groups as NavGroup[], t.intro, t.k === "industries" ? [n.ind.all, n.ind.explore] : undefined)}
              </div>
            ))}
          </nav>
          <div className="rt">
            <button id="snd" type="button" hidden aria-hidden="true" tabIndex={-1} />
            <a className="msign" href={acct.href}>{acct.label}</a>
            <button className="burger" id="burger" type="button" aria-label={n.menu}><i /><i /></button>
          </div>
        </div>
      </header>
      <div id="mnav">
        {top.map((t) => (
          <details key={t.k}>
            <summary>{t.label}</summary>
            {(t.groups as NavGroup[]).map((g) => (
              <div key={g.g}>
                <h6>{g.g}</h6>
                {g.items.map((x) => <a key={x.t + x.to} className="sub" href={to(x)}>{x.t}</a>)}
              </div>
            ))}
            {t.k === "industries" && [n.ind.all, n.ind.explore].map((x) => <a key={x.to} className="sub" href={to(x)}>{x.t} →</a>)}
          </details>
        ))}
        <div className="mutil">
          <a href={`${home}/media`}>{n.util.insights}</a>
          <a href={`${home}/about`}>{n.util.about}</a>
          <a href={`${home}/investors`}>{n.util.investors}</a>
          <a href={`${home}/partners`}>{n.util.partners}</a>
          <a href={`/portal/login${lq}`}>{n.util.signIn}</a>
          <a href={`${home}/signup`}>{n.util.signUp}</a>
        </div>
        <div className="mlang"><LanguageSwitcher locale={locale} /></div>
        <a className="mcta" href={`${home}/checkup`}>{n.check}</a>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html:
            "(function(){var b=document.getElementById('burger');if(b)b.onclick=function(){document.body.classList.toggle('mopen')};document.querySelectorAll('#mnav a').forEach(function(a){a.addEventListener('click',function(){document.body.classList.remove('mopen')})})})();",
        }}
      />
    </>
  );
}
