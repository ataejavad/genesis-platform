"use client";

import { useEffect, useRef } from "react";

/**
 * The company file as six glass slabs, L0 to L5 (the 3D site's Persona scene, 2026-12-31), drawn on a canvas with a
 * tiny perspective engine: no 3D library. Slabs drop into the stack as the visitor fills the form (window event
 * `door:progress`, 0..1), the stack shakes on a wrong password and glows when the door opens (`door:state`).
 * Drag turns it. Reduced motion: a still picture.
 */
export type DoorState = "idle" | "busy" | "ok" | "error";

export function doorProgress(p: number) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("door:progress", { detail: Math.max(0, Math.min(1, p)) }));
}
export function doorState(s: DoorState) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("door:state", { detail: s }));
  const el = document.querySelector(".door3d");
  if (el) { el.classList.remove("d3-err"); if (s === "error") { void (el as HTMLElement).offsetWidth; el.classList.add("d3-err"); } }
}

type V = [number, number, number];

export function Stack3D({ levels = 6, start = 1, accent = "#ff5a1f", labels = true, className, mini = false, lit: litFixed }: {
  levels?: number; start?: number; accent?: string; labels?: boolean; className?: string; mini?: boolean; lit?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1, raf = 0, t0 = performance.now();
    let target = litFixed ?? start, state: DoorState = "idle", shake = 0, glow = 0;
    let yaw = -0.62, yawGoal = -0.62, drag: number | null = null, mx = 0, my = 0;
    const pos = Array.from({ length: levels }, (_, i) => (i < target ? 0 : 1)); // 0 = in the stack, 1 = floating ghost

    const fit = () => {
      const r = cv.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(W * H > 400000 ? 1.5 : 2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    let visible = true;
    const io = new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was && !still) raf = requestAnimationFrame(frame); });
    io.observe(cv);

    const onProg = (e: Event) => { if (litFixed === undefined) target = Math.max(start, Math.round((e as CustomEvent<number>).detail * levels)); };
    const onState = (e: Event) => {
      state = (e as CustomEvent<DoorState>).detail;
      if (state === "error") shake = 1;
      if (state === "ok") { target = levels; glow = 1; }
    };
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5;
      if (drag !== null) { yawGoal += (e.clientX - drag) * 0.008; drag = e.clientX; }
    };
    const onDown = (e: PointerEvent) => { drag = e.clientX; cv.setPointerCapture?.(e.pointerId); };
    const onUp = () => { drag = null; };
    window.addEventListener("door:progress", onProg);
    window.addEventListener("door:state", onState);
    window.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);

    const light: V = norm([-0.4, 0.9, 0.6]);
    function norm(v: V): V { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    const mix = (a: number[], b: number[], k: number) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
    const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const acc = hex(accent);

    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!still && drag === null) yawGoal += (-0.62 + Math.sin(t * 0.25) * 0.28 + mx * 0.5 - yawGoal) * 0.02;
      yaw += (yawGoal - yaw) * 0.08;
      const pitch = 0.5 + (still ? 0 : my * 0.12);
      for (let i = 0; i < levels; i++) pos[i] += ((i < target ? 0 : 1) - pos[i]) * (still ? 1 : 0.07);
      shake *= 0.9; glow *= 0.985;
      const sx = shake > 0.02 ? Math.sin(t * 60) * shake * 10 : 0;

      const scale = Math.min(W * 0.85, H) * (mini ? 0.36 : 0.23);
      const cx = W * (mini ? 0.5 : 0.52) + sx, cy = H * (mini ? 0.66 : 0.43);
      const cy0 = Math.cos(yaw), sy0 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const proj = (p: V): [number, number, number] => {
        const x1 = p[0] * cy0 - p[2] * sy0, z1 = p[0] * sy0 + p[2] * cy0;
        const y2 = p[1] * cp + z1 * sp, z2 = -p[1] * sp + z1 * cp;
        const f = 6 / (6 + z2);
        return [cx + x1 * f * scale, cy - y2 * f * scale, z2];
      };
      const rot = (n: V): V => {
        const x1 = n[0] * cy0 - n[2] * sy0, z1 = n[0] * sy0 + n[2] * cy0;
        return [x1, n[1] * cp + z1 * sp, -n[1] * sp + z1 * cp];
      };

      const h = 0.17, gap = 0.08;
      // a soft floor shadow
      const fl = proj([0, -0.02, 0]);
      const g = ctx.createRadialGradient(fl[0], fl[1], 0, fl[0], fl[1], scale * 1.3);
      g.addColorStop(0, `rgba(0,0,0,${mini ? 0.25 : 0.45})`); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(fl[0], fl[1], scale * 1.3, scale * 0.45, 0, 0, Math.PI * 2); ctx.fill();

      let topY = 0;
      for (let i = 0; i < levels; i++) {
        const k = pos[i];
        const ease = k * k * (3 - 2 * k);
        const bob = still ? 0 : Math.sin(t * 1.3 + i) * 0.03 * ease;
        const y0 = i * (h + gap) + ease * (0.16 + i * 0.07) + bob;
        const w = 1.55 - i * 0.07, d = 1.05 - i * 0.05;
        // stepped like the brand symbol: each level a little further back and right
        const ox = i * 0.05 + ease * 0.42, oz = -i * 0.03;
        const y1 = y0 + h;
        if (k < 0.5) topY = y1;
        const P: V[] = [
          [ox - w / 2, y0, oz - d / 2], [ox + w / 2, y0, oz - d / 2], [ox + w / 2, y0, oz + d / 2], [ox - w / 2, y0, oz + d / 2],
          [ox - w / 2, y1, oz - d / 2], [ox + w / 2, y1, oz - d / 2], [ox + w / 2, y1, oz + d / 2], [ox - w / 2, y1, oz + d / 2],
        ];
        const S = P.map(proj);
        const faces: { idx: number[]; n: V }[] = [
          { idx: [0, 1, 5, 4], n: [0, 0, -1] }, { idx: [1, 2, 6, 5], n: [1, 0, 0] },
          { idx: [2, 3, 7, 6], n: [0, 0, 1] }, { idx: [3, 0, 4, 7], n: [-1, 0, 0] }, { idx: [4, 5, 6, 7], n: [0, 1, 0] },
        ];
        const solid = 1 - ease;
        const isTop = i === target - 1 && state !== "ok";
        for (const fc of faces) {
          const pts = fc.idx.map((j) => S[j]);
          const rn = rot(fc.n);
          if (rn[2] > 0.02) continue; // facing away from the camera
          const lum = Math.max(0, fc.n[0] * light[0] + fc.n[1] * light[1] + fc.n[2] * light[2]);
          const base = mix([96, 92, 86], [239, 233, 220], 0.35 + lum * 0.65);
          const warm = glow > 0.02 ? mix(base, acc, glow * 0.35) : base;
          ctx.beginPath();
          pts.forEach((p, j) => (j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.closePath();
          ctx.fillStyle = rgb(warm, 0.05 + solid * 0.95);
          ctx.fill();
          ctx.lineWidth = isTop && fc.n[1] === 1 ? 1.6 : 1;
          ctx.strokeStyle = isTop && fc.n[1] === 1 ? rgb(acc, 0.95) : solid > 0.5 ? "rgba(20,22,28,.35)" : "rgba(243,241,236,.28)";
          ctx.stroke();
        }
        if (labels && !mini) {
          const a = proj([ox + w / 2 + 0.12, y0 + h / 2, oz + d / 2]);
          ctx.font = `italic ${Math.max(12, scale * 0.075)}px 'Instrument Serif', Georgia, serif`;
          ctx.fillStyle = i < target ? (isTop ? rgb(acc) : "rgba(243,241,236,.8)") : "rgba(243,241,236,.35)";
          ctx.fillText(`L${i}`, a[0] + 8, a[1] + 4);
        }
      }
      // the orange step marker walking on top of the stack
      if (!mini || target > 0) {
        const m = proj([0.05 * (target - 1) + Math.sin(t * 0.8) * 0.25, topY + 0.02, Math.cos(t * 0.8) * 0.18]);
        const r = Math.max(3, scale * 0.025) * (1 + glow * 0.8);
        // glow drawn as a gradient: shadowBlur is too slow on large, sharp canvases
        const gr = ctx.createRadialGradient(m[0], m[1], 0, m[0], m[1], r * (4 + glow * 4));
        gr.addColorStop(0, rgb(acc, 0.55)); gr.addColorStop(1, rgb(acc, 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(m[0], m[1], r * (4 + glow * 4), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgb(acc);
        ctx.beginPath(); ctx.arc(m[0], m[1], r, 0, Math.PI * 2); ctx.fill();
      }
      if ((!still && visible && !document.hidden) || drag !== null) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const wake = () => { if (!document.hidden && !still) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } };
    document.addEventListener("visibilitychange", wake);
    // with reduced motion the picture still answers the form
    const redraw = () => { if (still) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } };
    window.addEventListener("door:progress", redraw);
    window.addEventListener("door:state", redraw);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("door:progress", onProg); window.removeEventListener("door:state", onState);
      window.removeEventListener("door:progress", redraw); window.removeEventListener("door:state", redraw);
      window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
      cv.removeEventListener("pointerdown", onDown);
    };
  }, [levels, start, accent, labels, mini, litFixed]);
  return <canvas ref={ref} className={className} aria-hidden="true" style={{ width: "100%", height: "100%", display: "block", touchAction: "pan-y", cursor: "grab" }} />;
}
