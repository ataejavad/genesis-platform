"use client";

import { NavIcon } from "@/ui/NavIcon";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { FONTS_3D } from "@/ui/door3d/fonts";
import "@/ui/door3d/portal3d.css";
import { LANG_NAMES, PORTAL_LANGS } from "@/config/portal-copy";
import { workspaceCopy } from "@/config/workspace-copy";
import { authClient } from "@/lib/auth-client";
import { useFold } from "./useFold";

export type ShellNav = { href: string; label: string; icon: string; count?: number };

/** Shell of the outside doors (customer dashboard, partner portal): multilingual, no links to internal doors. */
export function AppShell({ door, nav, brand, company, user, banner, lang, langLabel, setLanguage, loginPath, children }: {
  door: string; nav: ShellNav[]; brand: string; company: string; user: string; banner?: string | null; lang: string; langLabel: string;
  setLanguage: (lang: string) => Promise<void>; loginPath: string; children: React.ReactNode;
}) {
  const path = usePathname();
  const [pending, start] = useTransition();
  const [folded, toggleFold] = useFold("menu");
  const f = workspaceCopy(lang).fold;
  const home = nav[0]?.href;
  const active = (href: string) => (href === home ? path === href : path.startsWith(href));
  // the light that follows the pointer over cards and tiles (3D look, 2026-12-31): one listener, two CSS variables
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest?.<HTMLElement>(".card, .tile, .ws-tile, .kanban .task");
      if (!card) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    };
    el.addEventListener("pointermove", move);
    return () => { el.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  // phones: the menu is one sideways bar; keep the open section in view
  useEffect(() => {
    if (!window.matchMedia("(max-width: 1000px)").matches) return;
    root.current?.querySelector<HTMLElement>(".sidebar nav a.active")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);
  return (
    <div ref={root} className={`shell s3d${folded ? " nav-folded" : ""}`}>
      <link rel="stylesheet" href={FONTS_3D} precedence="default" />
      <a className="skip" href="#main">Skip to content</a>
      <aside className="sidebar">
        <div className="brand"><span className="logo">L</span><i className="lg3" aria-hidden /><span className="lbl">{brand}</span></div>
        <div className="door">{door}</div>
        <nav>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={active(n.href) ? "active" : ""} aria-current={active(n.href) ? "page" : undefined} title={folded ? n.label : undefined}>
              <span className="nav-ico-wrap" aria-hidden><NavIcon icon={n.icon} /></span><span className="lbl">{n.label}</span>{n.count ? <span className="count">{n.count}</span> : null}
            </Link>
          ))}
        </nav>
        <button type="button" className="nav-fold" onClick={toggleFold} aria-expanded={!folded} aria-label={folded ? f.menuShow : f.menuHide} title={folded ? f.menuShow : f.menuHide}>
          <span aria-hidden className="nav-fold-ico">«</span><span className="lbl">{f.menuHide}</span>
        </button>
      </aside>
      <div className="main">
        {banner && <div className="demo-banner">{banner}</div>}
        <header className="topbar">
          <b>{company}</b>
          <div className="user">
            <label className="lang-switch"><span aria-hidden>🌐</span><span className="sr-only">{langLabel}</span>
              <select value={lang} disabled={pending} onChange={(e) => start(() => setLanguage(e.target.value))}>
                {PORTAL_LANGS.map((l) => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}
              </select>
            </label>
            <span className="small">{user}</span>
            <span className="avatar">{user.slice(0, 1)}</span>
            <button className="btn sm" onClick={async () => { await authClient.signOut(); window.location.href = loginPath; }} aria-label="Sign out">⎋</button>
          </div>
        </header>
        <div className="content" id="main"><div className="s3d-page" key={path}>{children}</div></div>
      </div>
    </div>
  );
}
