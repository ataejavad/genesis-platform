"use client";

import { useRef } from "react";
import { Stack3D } from "./Stack3D";

/**
 * Profile card in the 3D look (2026-12-31): a dark card that tilts toward the pointer with a moving glare, the person's or
 * company's mark, a few facts, and (optional) the company file as a small stack of slabs.
 */
export function IdCard3D({ kicker, name, sub, facts, lit, people }: {
  kicker: string; name: string; sub?: string; facts: { label: string; value: string }[]; lit?: number; people?: string[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 14}deg`);
    el.style.setProperty("--gx", `${x * 100}%`);
    el.style.setProperty("--gy", `${y * 100}%`);
  };
  const leave = () => { const el = ref.current; if (el) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); } };
  return (
    <div className="idc3-wrap" onPointerMove={move} onPointerLeave={leave}>
      <div className="idc3" ref={ref}>
        <div className="idc3-glare" aria-hidden />
        <div className="idc3-body">
          <small className="idc3-kicker"><i aria-hidden />{kicker}</small>
          <div className="idc3-name"><span className="idc3-mono" aria-hidden>{name.trim().slice(0, 1).toUpperCase()}</span><div><b>{name}</b>{sub && <span className="ltr">{sub}</span>}</div></div>
          <dl className="idc3-facts">
            {facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
          </dl>
          {people && people.length > 0 && <div className="idc3-people">{people.slice(0, 8).map((p, i) => <span key={p + i} title={p}>{p.slice(0, 1).toUpperCase()}</span>)}</div>}
        </div>
        {lit !== undefined && <div className="idc3-stack" aria-hidden><Stack3D mini labels={false} lit={lit} /></div>}
      </div>
    </div>
  );
}
