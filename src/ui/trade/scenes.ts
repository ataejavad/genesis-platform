/*
 * Opening scenes of the industry template, drawn on a canvas with a tiny 3D projection (no library). A trade pack
 * names its scene; a trade without its own scene uses "general" until one is designed, so a new industry never waits
 * for design. Scenes take only progress and the chosen segment: every word on screen comes from the trade pack.
 *  - drawing-to-part: a drawing becomes a part in four steps (sheet bent and welded, a shaft turned, a frame welded);
 *    segment i uses shape i % 3.
 *  - general: a request travels over four steps of the trade (the pack's stage names) and lights each one.
 */

export type Pt = [number, number, number];
type Poly = { p: Pt[]; c: number; noStroke?: boolean };
type Line = { pts: Pt[]; prog: number; weld?: boolean; dim?: boolean };
export type SceneOut = { s: number; st: number; emit: [number, number] | null };
export type SceneArgs = { ctx: CanvasRenderingContext2D; W: number; H: number; p: number; seg: number; yaw: number; pit: number; dpr: number; mobile: boolean; time: number };
export type Scene = { draw: (a: SceneArgs) => SceneOut; sparks: boolean };

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number): Poly[] {
  const P: Pt[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  return [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]].map((f) => ({ p: f.map((i) => P[i]), c }));
}
function circ(cx: number, cy: number, cz: number, r: number, ax: "x" | "y" | "z", n = 20): Pt[] {
  const o: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r;
    o.push(ax === "y" ? [cx + u, cy, cz + v] : ax === "x" ? [cx, cy + u, cz + v] : [cx + u, cy + v, cz]);
  }
  return o;
}
function proj(q: Pt, yaw: number, pit: number, cx: number, cy: number, sc: number): Pt {
  let [x, y, z] = q;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  [x, z] = [x * cyw - z * syw, x * syw + z * cyw];
  const cp = Math.cos(pit), sp = Math.sin(pit);
  [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const d = 6 / (6 + z);
  return [cx + x * sc * d, cy - y * sc * d, z];
}

const COL = [[232, 228, 219], [205, 200, 190], [30, 32, 38], [176, 182, 188], [255, 90, 31]];

function render(a: SceneArgs, P: Poly[], L: Line[], weld: Pt | null, ghost = 1, emitLine = true): [number, number] | null {
  const { ctx, W, H, yaw, pit, dpr, mobile } = a;
  ctx.clearRect(0, 0, W, H);
  const cx = W * (mobile ? 0.3 : 0.72), cy = H * (mobile ? 0.76 : 0.47), sc = Math.min(W, H) * (mobile ? 0.12 : 0.15);
  const Lt: Pt = [0.4, 0.8, 0.45], ln = Math.hypot(...Lt);
  const polys = P.map((f) => {
    const pr = f.p.map((q) => proj(q, yaw, pit, cx, cy, sc));
    const z = pr.reduce((s, q) => s + q[2], 0) / pr.length;
    const [p0, p1, p2] = f.p;
    const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const nl = Math.hypot(n[0], n[1], n[2]) || 1;
    const sh = 0.42 + 0.58 * Math.abs((n[0] * Lt[0] + n[1] * Lt[1] + n[2] * Lt[2]) / nl / ln);
    return { pr, z: z - (f.c === 2 ? 0.02 : 0), f, sh };
  }).sort((A, B) => B.z - A.z);
  for (const o of polys) {
    const c = COL[o.f.c];
    ctx.beginPath();
    o.pr.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    ctx.closePath();
    ctx.fillStyle = o.f.c === 2 ? "rgba(11,12,15,.85)" : `rgba(${(c[0] * o.sh) | 0},${(c[1] * o.sh) | 0},${(c[2] * o.sh) | 0},${ghost})`;
    ctx.fill();
    if (!o.f.noStroke) {
      ctx.strokeStyle = "rgba(11,12,15,.35)";
      ctx.lineWidth = dpr;
      ctx.stroke();
    }
  }
  let emit: [number, number] | null = null;
  for (const l of L) {
    const pr = l.pts.map((q) => proj(q, yaw, pit, cx, cy, sc));
    let tot = 0;
    const seglen: number[] = [];
    for (let i = 1; i < pr.length; i++) {
      const d = Math.hypot(pr[i][0] - pr[i - 1][0], pr[i][1] - pr[i - 1][1]);
      seglen.push(d);
      tot += d;
    }
    let left = tot * clamp(l.prog);
    ctx.beginPath();
    ctx.moveTo(pr[0][0], pr[0][1]);
    let end: [number, number] = [pr[0][0], pr[0][1]];
    for (let i = 1; i < pr.length && left > 0; i++) {
      const f = Math.min(1, left / seglen[i - 1]);
      end = [pr[i - 1][0] + (pr[i][0] - pr[i - 1][0]) * f, pr[i - 1][1] + (pr[i][1] - pr[i - 1][1]) * f];
      ctx.lineTo(end[0], end[1]);
      left -= seglen[i - 1];
    }
    ctx.strokeStyle = l.dim ? "rgba(255,90,31,.6)" : l.weld ? "#ffb36b" : "#ff5a1f";
    ctx.lineWidth = (l.weld ? 4 : 2.2) * dpr;
    ctx.shadowColor = "#ff5a1f";
    ctx.shadowBlur = l.dim ? 0 : 14 * dpr;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (emitLine && !l.weld && !l.dim && l.prog < 1) emit = [end[0] / dpr, end[1] / dpr];
  }
  if (weld) {
    const q = proj(weld, yaw, pit, cx, cy, sc);
    emit = [q[0] / dpr, q[1] / dpr];
    ctx.beginPath();
    ctx.arc(q[0], q[1], 9 * dpr, 0, 7);
    ctx.fillStyle = "rgba(255,220,180,.9)";
    ctx.shadowColor = "#ff8a3d";
    ctx.shadowBlur = 30 * dpr;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  return emit;
}

/* drawing → part: three shapes (bent sheet, turned shaft, welded frame), four steps each */
function drawingToPart(a: SceneArgs): SceneOut {
  const s = clamp(a.p * 1.15) * 4, st = Math.min(3, Math.floor(s));
  const k = (i: number) => clamp(s - i);
  const P: Poly[] = [], L: Line[] = [];
  let weld: Pt | null = null;
  const shape = a.seg % 3;
  if (shape === 0) {
    const W = 1.25, D = 0.85, h = 0.7, A = ease(k(1)) * Math.PI / 2, B = ease(clamp((s - 1) * 1.4 - 0.3)) * Math.PI / 2;
    const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
    P.push({ p: [[-W, 0, -D], [W, 0, -D], [W, 0, D], [-W, 0, D]], c: 0 });
    P.push({ p: [[-W, 0, -D], [-W, 0, D], [-W - h * cA, h * sA, D], [-W - h * cA, h * sA, -D]], c: 0 });
    P.push({ p: [[W, 0, D], [W, 0, -D], [W + h * cA, h * sA, -D], [W + h * cA, h * sA, D]], c: 0 });
    P.push({ p: [[W, 0, -D], [-W, 0, -D], [-W, h * sB, -D - h * cB], [W, h * sB, -D - h * cB]], c: 0 });
    P.push({ p: circ(0, 0.004, 0.1, 0.32, "y"), c: 2 });
    for (const sg of [-1, 1]) for (const z of [-0.42, 0.42]) {
      const t = 0.4, r = 0.085, o: Pt[] = [];
      for (let i = 0; i < 14; i++) {
        const an = (i / 14) * Math.PI * 2, u = Math.cos(an) * r, v = Math.sin(an) * r;
        o.push([sg * (W + (t + u) * cA), (t + u) * sA, z + v]);
      }
      P.push({ p: o, c: 2 });
    }
    if (s < 1) L.push({ pts: [[-W, 0, -D], [-W - h, 0, -D], [-W - h, 0, D], [-W, 0, D], [W, 0, D], [W + h, 0, D], [W + h, 0, -D], [W, 0, -D], [W, 0, -D - h], [-W, 0, -D - h], [-W, 0, -D]], prog: k(0) * 1.08 });
    if (s >= 2 && s < 3) {
      const t = k(2), side = t < 0.5 ? -1 : 1, tt = (t % 0.5) * 2;
      weld = [side * W, h * tt, -D];
    }
    if (s >= 2) {
      const t = k(2);
      for (const sd of [-1, 1]) {
        const done = sd < 0 ? clamp(t * 2) : clamp(t * 2 - 1);
        if (done > 0) L.push({ pts: [[sd * W, 0, -D], [sd * W, h * done, -D]], prog: 1, weld: true });
      }
    }
    return { s, st, emit: render(a, P, L, weld, s < 1 ? 0.18 + 0.6 * clamp(s - 0.3) : 1) };
  }
  if (shape === 1) {
    const N = 26, grow = 0.12 + 0.88 * ease(clamp(k(0) * 1.2));
    const secs: [number, number, number][] = [[-1.6, -0.6, 0.55 - 0.17 * ease(k(1))], [-0.6, 0.8, 0.55], [0.8, 1.6, 0.55 - 0.25 * ease(clamp(k(1) * 1.3 - 0.3))]];
    for (const [x0r, x1r, r] of secs) {
      const x0 = x0r * grow, x1 = x1r * grow;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
        P.push({ p: [[x0, Math.cos(a0) * r, Math.sin(a0) * r], [x1, Math.cos(a0) * r, Math.sin(a0) * r], [x1, Math.cos(a1) * r, Math.sin(a1) * r], [x0, Math.cos(a1) * r, Math.sin(a1) * r]], c: 0, noStroke: true });
      }
      P.push({ p: circ(x0, 0, 0, r, "x", N), c: 1 });
      P.push({ p: circ(x1, 0, 0, r, "x", N), c: 1 });
    }
    const m = k(2);
    if (m > 0) {
      const xa = -0.3, xb = -0.3 + 0.8 * ease(m);
      P.push({ p: [[xa, 0.552, -0.09], [xb, 0.552, -0.09], [xb, 0.552, 0.09], [xa, 0.552, 0.09]], c: 2 });
      if (m < 1) weld = [xb, 0.56, 0];
    }
    if (s >= 1 && s < 2) {
      const t = k(1);
      weld = [-1.6 + t * 3.2 > 0.8 ? 1.6 - (t * 3.2 - 2.4) : -1.6 + t * 3.2, 0.4, 0.3];
    }
    if (s < 1) L.push({ pts: [[-1.6 * grow, -0.6, 0.6], [1.6 * grow, -0.6, 0.6]], prog: 1, dim: true });
    return { s, st, emit: render(a, P, L, weld) };
  }
  const g = ease(clamp(k(0) * 1.2)), dy = -0.9, c = s > 3 ? 3 : 0, bw = 0.13;
  P.push(...box(-1.1, -0.84, dy, dy + 1.8 * g, -bw, bw, c), ...box(0.84, 1.1, dy, dy + 1.8 * g, -bw, bw, c));
  const drop = (1 - ease(k(1))) * 1.4;
  if (s >= 1) P.push(...box(-1.18, 1.18, dy + 1.8 + drop, dy + 2.06 + drop, -bw - 0.02, bw + 0.02, c));
  P.push(...box(-1.22, -0.72, dy - 0.03, dy, -0.3, 0.3, c), ...box(0.72, 1.22, dy - 0.03, dy, -0.3, 0.3, c));
  if (s >= 2) {
    const t = k(2);
    for (const sd of [-1, 1]) {
      const done = sd < 0 ? clamp(t * 2) : clamp(t * 2 - 1);
      if (done > 0) L.push({ pts: [[sd * 0.84, dy + 1.8, bw], [sd * 0.84, dy + 1.8, bw - 2 * bw * done]], prog: 1, weld: true });
    }
    if (t < 1) {
      const sd = t < 0.5 ? -1 : 1, tt = (t % 0.5) * 2;
      weld = [sd * 0.84, dy + 1.8, bw - 2 * bw * tt];
    }
  }
  return { s, st, emit: render(a, P, L, weld) };
}

/* general: four steps of the trade as plates on a rising path; a job travels over them and lights each one */
function general(a: SceneArgs): SceneOut {
  const s = clamp(a.p * 1.15) * 4, st = Math.min(3, Math.floor(s));
  const P: Poly[] = [];
  const plates: Pt[] = [[-1.5, -0.6, 0.6], [-0.5, -0.2, -0.2], [0.5, 0.2, 0.6], [1.5, 0.6, -0.2]];
  plates.forEach(([x, y, z], i) => {
    const on = s >= i + 0.6;
    const rise = ease(clamp(s * 1.6 - i * 0.5));
    P.push(...box(x - 0.42, x + 0.42, y - 0.08, y + 0.04 * rise, z - 0.42, z + 0.42, on ? 4 : i % 2));
    // a small stack per plate: the work done at this step
    for (let j = 0; j < 3; j++) if (on && s >= i + 0.6 + j * 0.12) P.push(...box(x - 0.28 + j * 0.2, x - 0.14 + j * 0.2, y + 0.04, y + 0.12 + j * 0.06, z - 0.12, z + 0.12, 3));
  });
  const path: Pt[] = plates.map(([x, y, z]) => [x, y + 0.06, z]);
  const L: Line[] = [{ pts: path, prog: clamp(s / 3.2) }];
  // the job: a card that moves from plate to plate
  const f = clamp(s / 3.2) * 3, i0 = Math.min(2, Math.floor(f)), t = ease(f - i0);
  const A = plates[i0], B = plates[i0 + 1];
  const jx = A[0] + (B[0] - A[0]) * t, jy = A[1] + (B[1] - A[1]) * t + 0.35 + Math.sin(a.time * 2) * 0.03, jz = A[2] + (B[2] - A[2]) * t;
  P.push(...box(jx - 0.16, jx + 0.16, jy, jy + 0.03, jz - 0.22, jz + 0.22, 0));
  const emit = render(a, P, L, null, 1, false);
  return { s, st, emit };
}

export const SCENES: Record<string, Scene> = {
  "drawing-to-part": { draw: drawingToPart, sparks: true },
  general: { draw: general, sparks: false },
};

export const sceneFor = (key: string): Scene => SCENES[key] ?? SCENES.general;
