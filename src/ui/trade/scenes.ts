/*
 * Opening scenes of the industry template, drawn on a canvas with a tiny 3D projection (no library). A trade pack
 * names its scene; a trade without its own scene uses "general" until one is designed, so a new industry never waits
 * for design. Scenes take only progress and the chosen segment: every word on screen comes from the trade pack.
 *  - drawing-to-part: a drawing becomes a part in four steps (sheet bent and welded, a shaft turned, a frame welded);
 *    segment i uses shape i % 3.
 *  - site-to-system: an installer's job in four steps: site visit (the room is measured), quote (the plan appears as
 *    ghosts where the units go), installation (units set, lines run and brazed or wired), hand-over (system runs,
 *    the declaration sheet comes up). Segment i % 3: heat pump + cylinder, split air conditioner, solar + inverter.
 *  - general: a request travels over four steps of the trade (the pack's stage names) and lights each one.
 */

export type Pt = [number, number, number];
type Poly = { p: Pt[]; c: number; noStroke?: boolean; /** drawn after the face it sits on (a fan on the front of a unit) */ front?: boolean };
type Line = { pts: Pt[]; prog: number; weld?: boolean; dim?: boolean };
export type SceneOut = { s: number; st: number; emit: [number, number] | null };
export type SceneArgs = { ctx: CanvasRenderingContext2D; W: number; H: number; p: number; seg: number; yaw: number; pit: number; dpr: number; mobile: boolean; time: number; /** objects per stage of this segment (config/scene-props.ts) */ props?: string[][] };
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

// 0 light, 1 warm grey, 2 dark glass, 3 steel, 4 brand orange, 5 baked crust, 6 dark crust, 7 dough / flour
const COL = [[232, 228, 219], [205, 200, 190], [30, 32, 38], [176, 182, 188], [255, 90, 31], [214, 158, 88], [158, 98, 48], [244, 236, 214]];

function render(a: SceneArgs, P: Poly[], L: Line[], weld: Pt | null, ghost = 1, emitLine = true, zoom = 1): [number, number] | null {
  const { ctx, W, H, yaw, pit, dpr, mobile } = a;
  ctx.clearRect(0, 0, W, H);
  const cx = W * (mobile ? 0.3 : 0.72), cy = H * (mobile ? 0.76 : 0.47), sc = Math.min(W, H) * (mobile ? 0.12 : 0.15) * zoom;
  const Lt: Pt = [0.4, 0.8, 0.45], ln = Math.hypot(...Lt);
  const polys = P.map((f) => {
    const pr = f.p.map((q) => proj(q, yaw, pit, cx, cy, sc));
    const z = pr.reduce((s, q) => s + q[2], 0) / pr.length;
    const [p0, p1, p2] = f.p;
    const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const nl = Math.hypot(n[0], n[1], n[2]) || 1;
    const sh = 0.42 + 0.58 * Math.abs((n[0] * Lt[0] + n[1] * Lt[1] + n[2] * Lt[2]) / nl / ln);
    return { pr, z: z - (f.front ? 0.08 : f.c === 2 ? 0.02 : 0), f, sh };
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


/* site → system: what an installer really does, from the site visit to a running system and its paperwork */
function cylinder(x: number, z: number, y0: number, y1: number, r: number, c: number, n = 22): Poly[] {
  const o: Poly[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    o.push({ p: [[x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r], [x + Math.cos(a1) * r, y1, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y1, z + Math.sin(a0) * r]], c, noStroke: true });
  }
  o.push({ p: circ(x, y1, z, r, "y", n), c: 1 });
  return o;
}
function fan(cx: number, cy: number, cz: number, r: number, turn: number): Poly[] {
  const o: Poly[] = [{ p: circ(cx, cy, cz, r, "z"), c: 2, front: true }, { p: circ(cx, cy, cz - 0.002, r * 0.18, "z"), c: 3, front: true }];
  for (let b = 0; b < 3; b++) {
    const a = turn + (b / 3) * Math.PI * 2, w = 0.45;
    o.push({ p: [[cx, cy, cz - 0.004], [cx + Math.cos(a - w) * r * 0.85, cy + Math.sin(a - w) * r * 0.85, cz - 0.004], [cx + Math.cos(a + w * 0.4) * r * 0.9, cy + Math.sin(a + w * 0.4) * r * 0.9, cz - 0.004]], c: 3, noStroke: true, front: true });
  }
  return o;
}
/** point at fraction t along a polyline */
function along(pts: Pt[], t: number): Pt {
  const len: number[] = [];
  let tot = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    len.push(d);
    tot += d;
  }
  let left = tot * clamp(t);
  for (let i = 1; i < pts.length; i++) {
    if (left <= len[i - 1]) {
      const f = len[i - 1] ? left / len[i - 1] : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, pts[i - 1][2] + (pts[i][2] - pts[i - 1][2]) * f];
    }
    left -= len[i - 1];
  }
  return pts[pts.length - 1];
}

function siteToSystem(a: SceneArgs): SceneOut {
  const s = clamp(a.p * 1.15) * 4, st = Math.min(3, Math.floor(s));
  const k = (i: number) => clamp(s - i);
  const P: Poly[] = [], L: Line[] = [];
  let glow: Pt | null = null;
  const kind = a.seg % 3, fy = -0.9;
  // 1 site visit: floor and the outside wall come up, the installer's tape runs round the room
  const up = ease(clamp(k(0) * 1.4));
  P.push(...box(-1.7, 1.7, fy - 0.06, fy, -0.95, 0.95, 1));
  P.push(...box(-0.05, 0.05, fy, fy + (kind === 1 ? 1.6 : 1.15) * up, -0.95, 0.95, 0));
  if (s < 1.2) L.push({ pts: [[-1.6, fy + 0.01, 0.85], [-1.6, fy + 0.01, -0.85], [-0.1, fy + 0.01, -0.85], [-0.1, fy + 0.01, 0.85], [-1.6, fy + 0.01, 0.85], [-1.6, fy + 1.2, 0.85]], prog: k(0) * 1.1, dim: s >= 1 });
  // 2 quote: the units appear as ghosts where they will go; 3 installation: they are set and connected
  const set = ease(clamp(k(2) * 1.6)), drop = s < 2 ? 0 : (1 - set) * 0.3, plan = s >= 1;
  const ghost = (c: number) => (s < 2 ? 3 : c);
  let lines: Pt[][] = [];
  let unit: Poly[] = [];
  const run = a.time * (s >= 3 ? 7 : 0);
  if (kind === 0) {
    // heat pump outside on its pad, hot-water cylinder inside, flow and return through the wall
    P.push(...box(0.5, 1.5, fy, fy + 0.05, -0.45, 0.35, 1));
    unit = [...box(0.58, 1.42, fy + 0.05 + drop, fy + 0.8 + drop, -0.35, 0.22, ghost(0)), ...fan(1.0, fy + 0.43 + drop, -0.354, 0.26, run)];
    unit.push(...cylinder(-0.85, -0.2, fy, fy + (0.2 + 1.0 * (s < 2 ? 1 : set)), 0.3, ghost(0)));
    lines = [0.18, 0.32].map((dy) => [[0.58, fy + dy, -0.05], [0.05, fy + dy, -0.05], [-0.05, fy + dy, -0.05], [-0.4, fy + dy, -0.05], [-0.4, fy + dy, -0.2], [-0.55, fy + dy, -0.2]] as Pt[]);
  } else if (kind === 1) {
    // split air conditioner: outdoor unit on brackets, indoor unit high on the wall, refrigerant pair up the wall
    unit = [...box(0.45, 0.47, fy + 0.25, fy + 0.29, -0.35, 0.25, 3), ...box(0.6, 1.36, fy + 0.3 + drop, fy + 0.9 + drop, -0.32, 0.18, ghost(0)), ...fan(0.96, fy + 0.6 + drop, -0.324, 0.22, run)];
    unit.push(...box(-0.34, -0.06, fy + 1.25 + drop * 0.4, fy + 1.5 + drop * 0.4, -0.55, 0.45, ghost(0)));
    lines = [0.0, 0.08].map((dz) => [[0.6, fy + 0.45, -0.1 + dz], [0.3, fy + 0.45, -0.1 + dz], [0.3, fy + 1.35, -0.1 + dz], [0.05, fy + 1.35, -0.1 + dz], [-0.06, fy + 1.35, -0.1 + dz]] as Pt[]);
  } else {
    // solar: panels on a rack outside, rising away from the viewer; inverter and battery inside, cables to the board
    const rows = 2, cols = 3, x0s = 0.35, pw = 0.4, zl = -0.35, zh = 0.75, yl = fy + 0.12, yh = fy + 0.85;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = s < 2 || set * (rows * cols) > r * cols + c;
      const t0 = r / rows + 0.02, t1 = (r + 1) / rows - 0.02, lift = on ? 0 : 0.5;
      const za = zl + (zh - zl) * t0, zb = zl + (zh - zl) * t1, ya = yl + (yh - yl) * t0 + lift, yb = yl + (yh - yl) * t1 + lift;
      const xa = x0s + c * pw + 0.02, xb = xa + pw - 0.04;
      unit.push({ p: [[xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb]], c: s < 2 ? 3 : 2 });
    }
    for (const x of [x0s + 0.05, x0s + cols * pw - 0.05]) unit.push(...box(x - 0.02, x + 0.02, fy, yh, zh - 0.03, zh + 0.01, 3));
    unit.push(...box(-0.3, -0.06, fy + 0.75 + drop * 0.4, fy + 1.15 + drop * 0.4, -0.3, 0.1, ghost(0)));
    unit.push(...box(-0.75, -0.3, fy, fy + (s < 2 ? 0.6 : 0.6 * set), -0.7, -0.35, ghost(1)));
    lines = [[[0.4, yl + 0.05, zl + 0.1], [0.2, fy + 0.3, zl + 0.1], [0.2, fy + 0.95, -0.1], [0.05, fy + 0.95, -0.1], [-0.06, fy + 0.95, -0.1]], [[-0.18, fy + 0.75, -0.1], [-0.18, fy + 0.5, -0.5], [-0.3, fy + 0.4, -0.5]]];
  }
  if (plan) P.push(...unit);
  if (s >= 2) {
    const t = k(2);
    for (const l of lines) L.push({ pts: l, prog: s >= 3 ? 1 : clamp(t * 1.3 - 0.2), weld: s >= 3, dim: s < 3 });
    if (t > 0.2 && t < 1) glow = along(lines[0], clamp(t * 1.3 - 0.2));
  }
  // 4 hand-over: the system runs (flow travels the lines, light on) and the declaration sheet rises, ticked
  if (s >= 3) {
    const h = k(3);
    glow = along(lines[0], (a.time * 0.5) % 1);
    const y0 = fy + 0.05 + 1.3 * ease(h), x0 = -1.55, x1 = -1.05;
    P.push({ p: [[x0, y0, 0.55], [x1, y0, 0.55], [x1, y0 + 0.62, 0.45], [x0, y0 + 0.62, 0.45]], c: 0 });
    for (let i = 0; i < 4; i++) L.push({ pts: [[x0 + 0.06, y0 + 0.48 - i * 0.1, 0.53 - i * 0.016], [x1 - 0.06 - (i === 3 ? 0.18 : 0), y0 + 0.48 - i * 0.1, 0.53 - i * 0.016]], prog: clamp(h * 3 - i * 0.35), dim: true });
    if (h > 0.7) L.push({ pts: [[x1 - 0.2, y0 + 0.12, 0.52], [x1 - 0.15, y0 + 0.07, 0.52], [x1 - 0.06, y0 + 0.2, 0.5]], prog: clamp((h - 0.7) * 4), weld: true });
  }
  const emit = render(a, P, L, glow, 1, false, 1.22);
  // while running, the light travels the lines without sparks (sparks belong to brazing during installation)
  return { s, st, emit: s >= 3 ? null : emit };
}

/*
 * Objects of the trade (config/scene-props.ts), drawn at a station: x, y = top of the plate, z; h = 0..1 how far it has
 * risen. Each is a few boxes and cylinders, sized to sit on a plate 0.84 wide, so any trade's stage can show its work.
 */
type Prop = (x: number, y: number, z: number, h: number, t: number, on: boolean) => { P: Poly[]; L: Line[] };
const loaf = (x: number, y: number, z: number, h: number, c = 5): Poly[] => [...box(x - 0.09, x + 0.09, y, y + 0.05 * h, z - 0.05, z + 0.05, c), ...box(x - 0.07, x + 0.07, y + 0.05 * h, y + 0.08 * h, z - 0.035, z + 0.035, c)];
const PROPS: Record<string, Prop> = {
  sack: (x, y, z, h) => ({ P: [...box(x - 0.13, x + 0.13, y, y + 0.3 * h, z - 0.1, z + 0.1, 7), ...box(x - 0.09, x + 0.09, y + 0.3 * h, y + 0.36 * h, z - 0.07, z + 0.07, 7), ...box(x + 0.16, x + 0.36, y, y + 0.2 * h, z - 0.08, z + 0.08, 7)], L: [] }),
  mixer: (x, y, z, h, t, on) => ({
    P: [...box(x - 0.2, x + 0.2, y, y + 0.06 * h, z - 0.16, z + 0.16, 3), ...cylinder(x - 0.04, z, y + 0.06 * h, y + 0.26 * h, 0.14, 3), ...box(x + 0.12, x + 0.18, y + 0.06 * h, y + 0.46 * h, z - 0.05, z + 0.05, 3), ...box(x - 0.06, x + 0.18, y + 0.4 * h, y + 0.46 * h, z - 0.05, z + 0.05, 3)],
    L: on ? [{ pts: circ(x - 0.04, y + 0.27 * h, z, 0.08 + 0.02 * Math.sin(t * 6), "y", 14), prog: 1, dim: true }] : [],
  }),
  dough: (x, y, z, h) => ({ P: [...box(x - 0.3, x + 0.3, y, y + 0.03, z - 0.2, z + 0.2, 1), ...[-0.18, 0, 0.18].flatMap((dx, i) => cylinder(x + dx, z + (i % 2 ? 0.08 : -0.06), y + 0.03, y + 0.03 + 0.06 * h, 0.07, 7, 14))], L: [] }),
  oven: (x, y, z, h, _t, on) => ({
    P: [...box(x - 0.3, x + 0.3, y, y + 0.42 * h, z - 0.22, z + 0.22, 3), { p: [[x - 0.24, y + 0.12 * h, z - 0.222], [x + 0.24, y + 0.12 * h, z - 0.222], [x + 0.24, y + 0.18 * h, z - 0.222], [x - 0.24, y + 0.18 * h, z - 0.222]], c: on ? 4 : 2, front: true }, { p: [[x - 0.24, y + 0.26 * h, z - 0.222], [x + 0.24, y + 0.26 * h, z - 0.222], [x + 0.24, y + 0.32 * h, z - 0.222], [x - 0.24, y + 0.32 * h, z - 0.222]], c: on ? 4 : 2, front: true }],
    L: [],
  }),
  tray: (x, y, z, h) => ({ P: [...box(x - 0.28, x + 0.28, y, y + 0.03, z - 0.18, z + 0.18, 3), ...[-0.16, 0, 0.16].flatMap((dx) => [-0.08, 0.08].flatMap((dz) => box(x + dx - 0.06, x + dx + 0.06, y + 0.03, y + 0.03 + 0.06 * h, z + dz - 0.05, z + dz + 0.05, 5)))], L: [] }),
  bread: (x, y, z, h) => ({ P: [...box(x - 0.3, x - 0.27, y, y + 0.5 * h, z - 0.16, z + 0.16, 3), ...box(x + 0.27, x + 0.3, y, y + 0.5 * h, z - 0.16, z + 0.16, 3), ...[0.08, 0.3].flatMap((yy) => [...box(x - 0.27, x + 0.27, y + yy * h, y + yy * h + 0.02, z - 0.16, z + 0.16, 1), ...[-0.15, 0.05].flatMap((dx) => loaf(x + dx + 0.05, y + yy * h + 0.02, z, h, yy > 0.2 ? 6 : 5))])], L: [] }),
  counter: (x, y, z, h) => ({ P: [...box(x - 0.34, x + 0.34, y, y + 0.26 * h, z - 0.14, z + 0.14, 0), ...box(x - 0.34, x + 0.34, y + 0.26 * h, y + 0.28 * h, z - 0.16, z + 0.16, 3), ...[-0.2, 0, 0.2].flatMap((dx) => loaf(x + dx, y + 0.28 * h, z, h))], L: [] }),
  van: (x, y, z, h) => ({ P: [...box(x - 0.34, x + 0.14, y + 0.05, y + 0.05 + 0.28 * h, z - 0.15, z + 0.15, 0), ...box(x + 0.14, x + 0.32, y + 0.05, y + 0.05 + 0.2 * h, z - 0.15, z + 0.15, 0), ...box(x + 0.2, x + 0.31, y + 0.12 * h + 0.05, y + 0.05 + 0.19 * h, z - 0.152, z - 0.15, 2), ...[-0.22, 0.2].flatMap((dx) => [-0.16, 0.16].flatMap((dz) => box(x + dx - 0.05, x + dx + 0.05, y, y + 0.09, z + dz - 0.015, z + dz + 0.015, 2)))], L: [] }),
  crates: (x, y, z, h) => ({ P: [...box(x - 0.28, x - 0.02, y, y + 0.16 * h, z - 0.13, z + 0.13, 1), ...box(x + 0.02, x + 0.28, y, y + 0.16 * h, z - 0.13, z + 0.13, 1), ...box(x - 0.14, x + 0.12, y + 0.16 * h, y + 0.32 * h, z - 0.13, z + 0.13, 1)], L: [] }),
  document: (x, y, z, h) => {
    const y0 = y + 0.02, top = y0 + 0.4 * h;
    return { P: [{ p: [[x - 0.15, y0, z + 0.06], [x + 0.15, y0, z + 0.06], [x + 0.15, top, z - 0.02], [x - 0.15, top, z - 0.02]], c: 0 }], L: h > 0.6 ? [0, 1, 2, 3].map((i) => ({ pts: [[x - 0.1, top - 0.08 - i * 0.07, z - 0.02 + (i + 1) * 0.013], [x + (i === 3 ? 0 : 0.1), top - 0.08 - i * 0.07, z - 0.02 + (i + 1) * 0.013]] as Pt[], prog: clamp((h - 0.6) * 4 - i * 0.2), dim: true })) : [] };
  },
  screen: (x, y, z, h, _t, on) => ({ P: [...box(x - 0.04, x + 0.04, y, y + 0.14 * h, z - 0.03, z + 0.03, 3), ...box(x - 0.24, x + 0.24, y + 0.14 * h, y + 0.44 * h, z - 0.02, z + 0.02, 2), ...(on ? box(x - 0.18, x + 0.04, y + 0.3 * h, y + 0.36 * h, z - 0.024, z - 0.021, 4) : [])], L: [] }),
  shelf: (x, y, z, h) => ({ P: [...box(x - 0.3, x - 0.27, y, y + 0.5 * h, z - 0.14, z + 0.14, 3), ...box(x + 0.27, x + 0.3, y, y + 0.5 * h, z - 0.14, z + 0.14, 3), ...[0.1, 0.3].flatMap((yy) => [...box(x - 0.27, x + 0.27, y + yy * h, y + yy * h + 0.02, z - 0.14, z + 0.14, 3), ...box(x - 0.2, x - 0.02, y + yy * h + 0.02, y + yy * h + 0.14 * h, z - 0.1, z + 0.1, 1), ...box(x + 0.04, x + 0.22, y + yy * h + 0.02, y + yy * h + 0.12 * h, z - 0.1, z + 0.1, 1)])], L: [] }),
  machine: (x, y, z, h, _t, on) => ({ P: [...box(x - 0.3, x + 0.3, y, y + 0.36 * h, z - 0.2, z + 0.2, 3), { p: [[x - 0.2, y + 0.14 * h, z - 0.202], [x + 0.1, y + 0.14 * h, z - 0.202], [x + 0.1, y + 0.3 * h, z - 0.202], [x - 0.2, y + 0.3 * h, z - 0.202]], c: 2, front: true }, ...box(x + 0.16, x + 0.24, y + 0.22 * h, y + 0.28 * h, z - 0.21, z - 0.2, on ? 4 : 1)], L: [] }),
  chair: (x, y, z, h, _t, on) => ({
    P: [...cylinder(x, z, y, y + 0.12 * h, 0.06, 3), ...box(x - 0.24, x + 0.14, y + 0.12 * h, y + 0.17 * h, z - 0.11, z + 0.11, 0), { p: [[x + 0.14, y + 0.17 * h, z - 0.11], [x + 0.14, y + 0.17 * h, z + 0.11], [x + 0.3, y + 0.4 * h, z + 0.11], [x + 0.3, y + 0.4 * h, z - 0.11]], c: 0 }, ...box(x - 0.3, x - 0.27, y, y + 0.5 * h, z + 0.16, z + 0.19, 3), ...box(x - 0.3, x - 0.04, y + 0.5 * h, y + 0.53 * h, z + 0.16, z + 0.19, 3), ...box(x - 0.1, x - 0.02, y + 0.44 * h, y + 0.5 * h, z + 0.12, z + 0.2, on ? 4 : 2)],
    L: [],
  }),
  calendar: (x, y, z, h, _t, on) => {
    const y0 = y + 0.02, top = y0 + 0.36 * h;
    const P: Poly[] = [{ p: [[x - 0.2, y0, z + 0.06], [x + 0.2, y0, z + 0.06], [x + 0.2, top, z - 0.02], [x - 0.2, top, z - 0.02]], c: 0 }, { p: [[x - 0.2, top - 0.06 * h, z - 0.008], [x + 0.2, top - 0.06 * h, z - 0.008], [x + 0.2, top, z - 0.021], [x - 0.2, top, z - 0.021]], c: 2 }];
    // one day's slot lights when the stage is reached: an appointment booked
    if (on && h > 0.6) { const cx = x + 0.02, cy = y0 + 0.14 * h; P.push({ p: [[cx - 0.05, cy - 0.035, z + 0.03], [cx + 0.05, cy - 0.035, z + 0.03], [cx + 0.05, cy + 0.035, z + 0.016], [cx - 0.05, cy + 0.035, z + 0.016]], c: 4, front: true }); }
    const L: Line[] = h > 0.5 ? [0, 1, 2].map((i) => ({ pts: [[x - 0.16, y0 + (0.07 + i * 0.075) * h, z + 0.05 - (0.07 + i * 0.075) * 0.22], [x + 0.16, y0 + (0.07 + i * 0.075) * h, z + 0.05 - (0.07 + i * 0.075) * 0.22]] as Pt[], prog: clamp((h - 0.5) * 3 - i * 0.2), dim: true })) : [];
    return { P, L };
  },
  phone: (x, y, z, h, t, on) => ({
    P: [...box(x - 0.2, x + 0.2, y, y + 0.05 * h, z - 0.13, z + 0.13, 3), ...box(x - 0.17, x - 0.03, y + 0.05 * h, y + 0.1 * h, z - 0.1, z + 0.1, 0), ...box(x + 0.02, x + 0.16, y + 0.05 * h, y + 0.08 * h, z - 0.1, z + 0.1, on ? 4 : 2)],
    L: on ? [0, 1].map((i) => ({ pts: circ(x - 0.1, y + 0.16 * h, z, 0.08 + i * 0.06 + 0.02 * Math.sin(t * 5 + i), "y", 14), prog: 1, dim: true })) : [],
  }),
  truck: (x, y, z, h) => ({ P: [...box(x - 0.38, x + 0.12, y + 0.06, y + 0.06 + 0.3 * h, z - 0.14, z + 0.14, 1), ...box(x + 0.15, x + 0.36, y + 0.06, y + 0.06 + 0.24 * h, z - 0.14, z + 0.14, 0), ...box(x + 0.24, x + 0.35, y + 0.15 * h + 0.06, y + 0.06 + 0.22 * h, z - 0.142, z - 0.14, 2), ...[-0.3, -0.16, 0.26].flatMap((dx) => [-0.15, 0.15].flatMap((dz) => box(x + dx - 0.045, x + dx + 0.045, y, y + 0.09, z + dz - 0.015, z + dz + 0.015, 2)))], L: [] }),
  tank: (x, y, z, h) => ({ P: [...cylinder(x, z, y, y + 0.46 * h, 0.17, 3), ...box(x + 0.17, x + 0.32, y + 0.1 * h, y + 0.14 * h, z - 0.02, z + 0.02, 3)], L: [] }),
};

/* general: four steps of the trade as plates on a rising path; a job travels over them and lights each one. With the
   trade's objects per stage (props), each plate shows that work instead of plain blocks. */
function general(a: SceneArgs): SceneOut {
  const s = clamp(a.p * 1.15) * 4, st = Math.min(3, Math.floor(s));
  const P: Poly[] = [], L: Line[] = [];
  const plates: Pt[] = [[-1.5, -0.6, 0.6], [-0.5, -0.2, -0.2], [0.5, 0.2, 0.6], [1.5, 0.6, -0.2]];
  plates.forEach(([x, y, z], i) => {
    const on = s >= i + 0.6;
    const rise = ease(clamp(s * 1.6 - i * 0.5));
    const kit = (a.props?.[i] ?? []).filter((k) => PROPS[k]);
    P.push(...box(x - 0.42, x + 0.42, y - 0.08, y + 0.04 * rise, z - 0.42, z + 0.42, on ? 4 : i % 2));
    if (kit.length) {
      // the trade's objects at this step rise as the job reaches it; before that they wait low and grey
      const h = 0.25 + 0.75 * ease(clamp((s - i) * 1.4 + 0.2));
      const spots = kit.length === 1 ? [[0, 0]] : kit.length === 2 ? [[-0.17, 0.05], [0.2, -0.1]] : [[-0.2, 0.12], [0.2, 0.12], [0, -0.2]];
      kit.forEach((k, j) => {
        const o = PROPS[k](x + spots[j][0] * (kit.length > 1 ? 1 : 0), y + 0.04 * rise, z + spots[j][1], h, a.time, on);
        P.push(...o.P);
        L.push(...o.L);
      });
    } else {
      // a small stack per plate: the work done at this step
      for (let j = 0; j < 3; j++) if (on && s >= i + 0.6 + j * 0.12) P.push(...box(x - 0.28 + j * 0.2, x - 0.14 + j * 0.2, y + 0.04, y + 0.12 + j * 0.06, z - 0.12, z + 0.12, 3));
    }
  });
  const path: Pt[] = plates.map(([x, y, z]) => [x, y + 0.06, z]);
  L.push({ pts: path, prog: clamp(s / 3.2) });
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
  "site-to-system": { draw: siteToSystem, sparks: false },
  general: { draw: general, sparks: false },
};

export const sceneFor = (key: string): Scene => SCENES[key] ?? SCENES.general;
