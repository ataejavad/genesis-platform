"use client";
import { useEffect } from "react";
import { sceneFor } from "./scenes";

/*
 * Motion layer of the industry template: the 3D opening scene, scroll scenes, the check and calculators, the example
 * business, the country and language switch. Runs after the page has loaded over server-rendered text; with reduced
 * motion it shows the end states without animation. Everything it writes comes from the page's data.
 */

type Card = { t: string; s?: string; state: string };
export type MotionData = {
  lang: string;
  locale: string;
  scene: string;
  segments: { key: string; stages: string[]; props: string[][] }[];
  columns: string[];
  board: Card[][][];
  levelIds: string[];
  times: number[];
  deadlines: { id: string; tags: string[]; title: string; offer: string }[];
  exampleTags: string[];
  calc: { requests: number; win: number; value: number; recover: number };
  incentive: { when: string; bands: { upTo: number; rate: number }[]; taxRate: number } | null;
  here: { c: string; l: string };
  versions: { c: string; l: string; path: string; ready: boolean }[];
  names: Record<string, string>;
  langNames: Record<string, string>;
  sw: { saved: string; switch: string; stay: string; suggest: string; now: string; changed: string; same: string; coming: string };
  tapWhat: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function TradeMotion({ data }: { data: MotionData }) {
  useEffect(() => {
    const D = data;
    const $ = (id: string) => document.getElementById(id);
    const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T & Element>(sel)] as T[];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
    const prog = (el: HTMLElement | null) => {
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - innerHeight));
    };
    const off: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(t: Window | Document | HTMLElement, ev: K | string, fn: (e: never) => void, opt?: AddEventListenerOptions) => {
      t.addEventListener(ev, fn as EventListener, opt);
      off.push(() => t.removeEventListener(ev, fn as EventListener));
    };
    const nf = new Intl.NumberFormat(D.locale);
    const money = (n: number) => new Intl.NumberFormat(D.locale, { style: "currency", currency: "EUR", notation: n >= 1e5 ? "compact" : "standard", maximumFractionDigits: n >= 1e5 ? 1 : 0 }).format(n);

    /* sound: a soft tick on scroll and choices, off until asked */
    let ac: AudioContext | null = null, soundOn = false, tickBuf: AudioBuffer | null = null;
    const tick = (r = 1) => {
      if (!soundOn || !ac || !tickBuf) return;
      const s = ac.createBufferSource();
      s.buffer = tickBuf;
      const g = ac.createGain();
      g.gain.value = 0.18;
      const f = ac.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = 900;
      s.connect(f).connect(g).connect(ac.destination);
      s.playbackRate.value = r * (0.95 + Math.random() * 0.1);
      s.start();
    };
    const snd = $("snd");
    if (snd)
      on(snd, "click", async () => {
        try {
          if (!ac) {
            ac = new AudioContext();
            const n = Math.floor(ac.sampleRate * 0.018);
            tickBuf = ac.createBuffer(1, n, ac.sampleRate);
            const d = tickBuf.getChannelData(0);
            for (let i = 0; i < n; i++) d[i] = (Math.sin((i / ac.sampleRate) * 2 * Math.PI * 2400) * 0.6 + (Math.random() * 2 - 1) * 0.4) * Math.exp(-i / (n * 0.18));
          }
          soundOn = !soundOn;
          if (soundOn) await ac.resume();
          else await ac.suspend();
          snd.classList.toggle("on", soundOn);
          snd.setAttribute("aria-pressed", String(soundOn));
        } catch {}
      });

    /* scramble: a short letter shuffle when a note changes */
    const scramble = (el: HTMLElement | null, txt: string) => {
      if (!el) return;
      const anyEl = el as HTMLElement & { _s?: number };
      clearInterval(anyEl._s);
      if (reduce) return void (el.textContent = txt);
      let f = 0;
      anyEl._s = window.setInterval(() => {
        f++;
        const n = Math.floor((txt.length * f) / 16);
        el.textContent = txt.slice(0, n) + txt.slice(n).replace(/[^\s]/g, () => "abcdefghijklmnopqrstuvwxyz"[(Math.random() * 26) | 0]);
        if (n >= txt.length) clearInterval(anyEl._s);
      }, 28);
    };

    /* 1. opening scene */
    const scene = sceneFor(D.scene);
    const pc = $("part") as HTMLCanvasElement | null, px = pc?.getContext("2d");
    const cv = $("sparks") as HTMLCanvasElement | null, cx = cv?.getContext("2d");
    const DPR = Math.min(2, devicePixelRatio || 1);
    const size = () => {
      for (const c of [pc, cv]) if (c) { c.width = c.offsetWidth * DPR; c.height = c.offsetHeight * DPR; }
    };
    size();
    on(window, "resize", size);
    let seg = 0, lastStage = -1, uy = 0, up = 0, suy = 0, sup = 0;
    let drag: number[] | null = null;
    if (pc) {
      on(pc, "pointerdown", (e: PointerEvent) => { drag = [e.clientX, e.clientY, uy, up]; pc.setPointerCapture(e.pointerId); });
      on(pc, "pointermove", (e: PointerEvent) => { if (!drag) return; uy = drag[2] + (e.clientX - drag[0]) * 0.008; up = clamp(drag[3] + (e.clientY - drag[1]) * 0.005, -0.5, 0.6); });
      on(pc, "pointerup", () => (drag = null));
    }
    const segBtns = $$("#seg button");
    const ibSeg = $$("[data-seg]", $("ibar") ?? document).filter((a) => a.tagName === "A");
    const setSeg = (i: number) => {
      seg = clamp(i, 0, D.segments.length - 1);
      segBtns.forEach((b, k) => b.classList.toggle("on", k === seg));
      ibSeg.forEach((a) => a.classList.toggle("on", Number(a.dataset.seg) === seg));
      $$(".qset").forEach((q) => (q.style.display = Number(q.dataset.seg) === seg ? "" : "none"));
      lastStage = -1;
    };
    segBtns.forEach((b) => on(b, "click", () => { setSeg(Number(b.dataset.i)); tick(1.5); }));
    ibSeg.forEach((a) =>
      on(a, "click", (e: MouseEvent) => {
        e.preventDefault();
        setSeg(Number(a.dataset.seg));
        $("ibar")?.classList.remove("open");
        scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }),
    );
    const qs = new URLSearchParams(location.search);
    const wantSeg = qs.get("seg");
    if (wantSeg) setSeg(Math.max(0, D.segments.findIndex((s) => s.key === wantSeg || String(D.segments.indexOf(s)) === wantSeg)));

    let P: { x: number; y: number; vx: number; vy: number; l: number }[] = [];
    let mx = -1, my = -1, pmx = -1, pmy = -1, lastMove = 0;
    on(window, "pointermove", (e: PointerEvent) => { mx = e.clientX; my = e.clientY; lastMove = performance.now(); }, { passive: true });
    const sparks = (emit: [number, number] | null) => {
      if (!cv || !cx) return;
      const r = cv.getBoundingClientRect();
      if (r.bottom < 0) return;
      cx.globalCompositeOperation = "destination-out";
      cx.fillStyle = "rgba(0,0,0,.3)";
      cx.fillRect(0, 0, cv.width, cv.height);
      let sx = 0, sy = 0, n = 0;
      if (emit) { sx = emit[0]; sy = emit[1]; n = reduce ? 2 : 9; }
      else if (scene.sparks && performance.now() - lastMove < 500 && mx >= 0) { sx = mx; sy = my - r.top; n = Math.min(12, Math.hypot(sx - pmx, sy - pmy) * 0.2) | 0; }
      pmx = sx; pmy = sy;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7, v = 4 + Math.random() * 9;
        P.push({ x: sx, y: sy, vx: Math.cos(a) * v * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * v, l: 1 });
      }
      cx.globalCompositeOperation = "lighter";
      cx.lineCap = "round";
      for (const p of P) {
        const ox = p.x, oy = p.y;
        p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.l -= 0.022 + Math.random() * 0.01;
        cx.strokeStyle = scene.sparks ? `rgba(255,${(150 + p.l * 90) | 0},${(60 + p.l * 80) | 0},${p.l})` : `rgba(255,140,90,${p.l * 0.6})`;
        cx.lineWidth = 1.6 * DPR * p.l + 0.4;
        cx.beginPath(); cx.moveTo(ox * DPR, oy * DPR); cx.lineTo(p.x * DPR, p.y * DPR); cx.stroke();
      }
      P = P.filter((p) => p.l > 0 && p.y < innerHeight + 40);
      if (P.length > 700) P.splice(0, P.length - 700);
    };

    /* 2. requests pile */
    const rdos = $$(".rdo"), pains = $$(".pain");
    const seedR = rdos.map((_, i) => ({ x: Math.sin(i * 12.9) * 30, y: Math.cos(i * 7.3) * 40, r: Math.sin(i * 3.1) * 9 }));

    /* 3. levels */
    const lvs = $$(".lv"), ldots = $$(".lvl .dots i");
    const board = (i: number) => {
      lvs.forEach((l, k) => l.classList.toggle("on", k === i));
      ldots.forEach((d, k) => d.classList.toggle("on", k <= i));
      const cols = $("cols");
      if (cols) cols.innerHTML = D.columns.map((c, k) => `<div class="col"><h5>${esc(c)}</h5>${(D.board[i]?.[k] ?? []).map((j) => `<div class="job ${esc(j.state)}"><b>${esc(j.t)}</b><span>${esc(j.s ?? "")}</span></div>`).join("")}</div>`).join("");
      const blv = $("blv");
      if (blv) blv.textContent = D.levelIds[i];
      const note = lvs[i]?.dataset.note;
      scramble($("bnote"), note ?? $("bnote")?.textContent ?? "");
    };

    /* 4. day */
    const mcards = $$(".mcard"), mks = $$(".mk");
    const hhmm = (t: number) => `${String(Math.floor(t)).padStart(2, "0")}:${String(Math.round((t - Math.floor(t)) * 60)).padStart(2, "0")}`;
    const t0 = D.times[0] ?? 7, t1 = (D.times.at(-1) ?? 18) + 0.4;

    /* 6. lanes */
    let laneX = 0, laneV = 0, lanesHover = false, lastY = scrollY, acc = 0;
    const lanes = document.querySelector<HTMLElement>(".lanes");
    if (lanes) { on(lanes, "pointerenter", () => (lanesHover = true)); on(lanes, "pointerleave", () => (lanesHover = false)); }
    let tkx = 0;

    /* rail and section colours */
    const secs = $$("main>section");
    const rail = $("rail");
    if (rail) rail.innerHTML = secs.map((s, i) => `<div><em>${i + 1}</em><i></i><span>${esc(s.dataset.name ?? "")}</span></div>`).join("");
    const railEls = rail ? ([...rail.children] as HTMLElement[]) : [];
    railEls.forEach((e, i) => on(e, "click", () => secs[i].scrollIntoView({ behavior: reduce ? "auto" : "smooth" })));

    /* 8. check: chips → what applies; calculators */
    const picked = new Map<string, Set<string>>();
    const groups = $$("[data-q]");
    const renderApply = () => {
      groups.forEach((g) => $$("button", g).forEach((b) => b.classList.toggle("on", picked.get(g.dataset.q!)?.has(b.dataset.tag ?? "") ?? false)));
      const tags = new Set([...picked.values()].flatMap((s) => [...s]).filter(Boolean));
      const list = D.deadlines.filter((d) => d.tags.includes("all") || d.tags.some((t) => tags.has(t)));
      const ul = $("apply");
      if (ul) ul.innerHTML = tags.size ? list.map((d) => `<li><b>${esc(d.title)}</b>: ${esc(d.offer)}</li>`).join("") : `<li>${esc(D.tapWhat)}</li>`;
      const ipc = $("ipc");
      if (ipc && D.incentive) ipc.style.display = tags.has(D.incentive.when) ? "block" : "none";
    };
    groups.forEach((g) =>
      $$("button", g).forEach((b) =>
        on(b, "click", () => {
          const q = g.dataset.q!, tag = b.dataset.tag ?? "";
          const s = picked.get(q) ?? new Set<string>();
          if (g.dataset.multi === "1") { if (s.has(tag)) s.delete(tag); else s.add(tag); }
          else { s.clear(); s.add(tag); }
          picked.set(q, s);
          renderApply();
          tick(1.4);
        }),
      ),
    );
    const num = (id: string) => Number(($(id) as HTMLInputElement | null)?.value ?? 0);
    const out = (id: string, v: string) => { const e = $(id); if (e) e.textContent = v; };
    const calc = () => {
      const q = num("c_q"), w = num("c_w") / 100, v = num("c_v"), b = num("c_b") / 100;
      out("o_q", nf.format(q)); out("o_w", `${Math.round(w * 100)}%`); out("o_v", money(v)); out("o_b", `${Math.round(b * 100)}%`);
      const o = q * (1 - w) * 12 * b;
      out("r_o", nf.format(Math.round(o))); out("r_e", money(o * v));
      if (D.incentive && $("c_m")) {
        const m = num("c_m");
        out("o_m", money(m));
        let extra = 0, from = 0;
        for (const band of D.incentive.bands) { extra += clamp(m - from, 0, band.upTo - from) * band.rate; from = band.upTo; }
        out("r_d", money(extra));
        out("r_s", `${money(extra * D.incentive.taxRate)} ·`);
      }
    };
    $$<HTMLInputElement>(".calc input").forEach((i) => on(i, "input", () => { calc(); tick(1.3); }));
    calc();
    renderApply();

    /* example business: marked parts change; the check takes its answers */
    const who = $("who");
    let whoT = 0;
    const example = (onEx: boolean) => {
      document.body.classList.toggle("pz", onEx);
      if (who) $$("button", who).forEach((b) => b.classList.toggle("on", (b.dataset.v === "1") === onEx));
      $$(".dl").forEach((d) => {
        const tags = (d.dataset.tags ?? "").split(" ");
        const mine = tags.includes("all") || tags.some((t) => D.exampleTags.includes(t));
        d.classList.toggle("you", onEx && mine);
        d.classList.toggle("notyou", onEx && !mine);
      });
      picked.clear();
      if (onEx) groups.forEach((g) => picked.set(g.dataset.q!, new Set($$("button", g).map((b) => b.dataset.tag ?? "").filter((t) => D.exampleTags.includes(t)))));
      renderApply();
      $("whoinfo")?.classList.add("show");
      clearTimeout(whoT);
      whoT = window.setTimeout(() => $("whoinfo")?.classList.remove("show"), 4500);
    };
    if (who) $$("button", who).forEach((b) => on(b, "click", () => { example(b.dataset.v === "1"); tick(1.5); }));

    /* industry bar: header hides on scroll down, jump menu follows, mobile menu */
    const ib = $("ibar");
    const J = $$("[data-j]");
    let ly = scrollY;
    on(window, "scroll", () => {
      const y = scrollY;
      if (ib && !ib.classList.contains("lopen")) document.body.classList.toggle("ibup", y > 160 && y > ly);
      // the "viewing as" bar waits until the opening screen is scrolled, so it never covers the segment buttons
      const s1 = $("s1");
      document.body.classList.toggle("past1", y > (s1 ? s1.offsetTop + s1.offsetHeight - innerHeight * 1.1 : innerHeight * 0.35));
      ly = y;
      if (J.length) {
        let cur = J[0];
        J.forEach((a) => { const s = $(a.dataset.j!); if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = a; });
        J.forEach((a) => a.classList.toggle("on", a === cur));
        const r2 = ib?.querySelector<HTMLElement>(".r2");
        if (r2 && (cur.offsetLeft < r2.scrollLeft || cur.offsetLeft + cur.offsetWidth > r2.scrollLeft + r2.clientWidth)) r2.scrollTo({ left: cur.offsetLeft - 20, behavior: "smooth" });
      }
    }, { passive: true });
    const ttl = ib?.querySelector<HTMLElement>(".ttl");
    if (ttl && ib) on(ttl, "click", () => { if (innerWidth < 900) ib.classList.toggle("open"); });

    /* country and language: own address per version; we suggest, we never redirect */
    const pop = $("lpop"), loc = ib?.querySelector<HTMLElement>(".loc");
    const vname = (c: string, l: string) => `${D.names[c] ?? c} · ${D.langNames[l] ?? l}`;
    const showC = (c: string) => {
      if (!pop) return;
      $$("button[data-c]", pop).forEach((b) => b.classList.toggle("on", b.dataset.c === c));
      $$("a.lg", pop).forEach((a) => (a.style.display = a.dataset.c === c ? "flex" : "none"));
    };
    if (loc && ib) on(loc, "click", (e: MouseEvent) => { e.stopPropagation(); ib.classList.toggle("lopen"); loc.setAttribute("aria-expanded", String(ib.classList.contains("lopen"))); showC(D.here.c); const bn = $("lbanner"); if (bn) bn.style.display = "none"; });
    if (pop) on(pop, "click", (e: MouseEvent) => { e.stopPropagation(); const b = (e.target as HTMLElement).closest<HTMLElement>("button[data-c]"); if (b) showC(b.dataset.c!); });
    on(document, "click", () => ib?.classList.remove("lopen"));
    on(document, "keydown", (e: KeyboardEvent) => { if (e.key === "Escape") ib?.classList.remove("lopen"); });
    const curSec = () => { let id = ""; $$("main section[id]").forEach((s) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) id = s.id; }); return id; };
    const remember = (c: string, l: string) => { try { localStorage.setItem("lp_loc", JSON.stringify({ c, l })); } catch {} };
    if (pop) $$<HTMLAnchorElement>("a.lg", pop).forEach((a) => on(a, "click", () => { remember(a.dataset.c!, a.dataset.l!); const sec = curSec(); a.href = `${a.getAttribute("href")!.split("#")[0]}?sw=1${sec ? `#${sec}` : ""}`; }));
    const toast = $("ltoast");
    const done = (c: string, l: string) => {
      if (!toast) return;
      const ready = D.versions.find((v) => v.c === c && v.l === l)?.ready;
      toast.innerHTML = `<b>${esc(D.sw.now.replace("{v}", vname(c, l)))}</b>${esc(D.sw.changed)}<br>${esc(D.sw.same)}${ready ? "" : `<br>${esc(D.sw.coming.replace("{c}", D.names[c] ?? c))}`}`;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 6500);
      $$(".cyn").forEach((x) => { x.classList.add("lflash"); setTimeout(() => x.classList.remove("lflash"), 1400); });
    };
    if (qs.get("sw")) {
      qs.delete("sw");
      history.replaceState(null, "", location.pathname + (qs.toString() ? `?${qs}` : "") + location.hash);
      remember(D.here.c, D.here.l);
      setTimeout(() => done(D.here.c, D.here.l), 500);
    } else {
      const bn = $("lbanner");
      let sv: { c: string; l: string } | null = null;
      try { sv = JSON.parse(localStorage.getItem("lp_loc") ?? "null"); } catch {}
      const offer = (txt: string, c: string, l: string) => {
        const v = D.versions.find((x) => x.c === c && x.l === l);
        if (!v || !bn) return;
        bn.querySelector("span")!.textContent = txt;
        const a = bn.querySelector("a")!;
        a.href = `${v.path}?sw=1`;
        a.onclick = () => remember(c, l);
        bn.style.display = "flex";
      };
      if (sv && (sv.c !== D.here.c || sv.l !== D.here.l)) offer(D.sw.saved.replace("{v}", vname(sv.c, sv.l)), sv.c, sv.l);
      else if (!sv) {
        const bl = (navigator.language || "").slice(0, 2);
        if (bl !== D.here.l && D.versions.some((v) => v.c === D.here.c && v.l === bl && v.ready)) offer(D.sw.suggest.replace("{l}", D.langNames[bl] ?? bl), D.here.c, bl);
      }
      const stay = bn?.querySelector("button");
      if (stay && bn) on(stay, "click", () => { bn.style.display = "none"; remember(D.here.c, D.here.l); });
    }

    /* frame loop */
    const T0 = performance.now() / 1000;
    let lastSec = -1, lastLv = -1, lastM = -1, raf = 0;
    const h1 = $$("#h1 span");
    const frame = (ms: number) => {
      const time = ms / 1000;
      let si = 0;
      secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.5) si = i; });
      if (si !== lastSec && secs[si]) {
        document.body.style.backgroundColor = secs[si].dataset.bg ?? "";
        document.body.style.color = secs[si].dataset.fg ?? "";
        railEls.forEach((e, i) => e.classList.toggle("on", i === si));
        lastSec = si;
      }
      // 1
      const s1 = $("s1"), p1 = prog(s1);
      h1.forEach((w, i) => { const k = reduce ? 1 : clamp((time - T0 - 0.2 - i * 0.1) / 0.8); w.style.filter = `blur(${(1 - k) * 14}px)`; w.style.opacity = String(0.1 + k * 0.9); w.style.display = "inline-block"; });
      let emit: [number, number] | null = null;
      if (pc && px && s1 && s1.getBoundingClientRect().bottom > 0) {
        suy += (uy - suy) * 0.12; sup += (up - sup) * 0.12;
        const pp = reduce ? Math.max(p1, 1) : p1;
        const yaw = -0.65 + pp * 1.1 + suy + (reduce ? 0 : Math.sin(performance.now() / 2600) * 0.05), pit = -(0.48 + sup);
        const r = scene.draw({ ctx: px, W: pc.width, H: pc.height, p: pp, seg, yaw, pit, dpr: DPR, mobile: innerWidth < 900, time, props: D.segments[seg]?.props });
        if (r.emit) emit = [r.emit[0], r.emit[1]];
        if (r.st !== lastStage) {
          const stn = $("stn");
          if (stn) stn.textContent = String(r.st + 1);
          scramble($("stl"), D.segments[seg]?.stages[r.st] ?? "");
          if (lastStage >= 0) tick(1.7);
          lastStage = r.st;
        }
        const q = document.querySelector<HTMLElement>(`.qset[data-seg="${seg}"]`);
        if (q) {
          q.classList.toggle("on", p1 > 0.04 || reduce);
          $$(".ql", q).forEach((l, i) => l.classList.toggle("on", r.s >= i + 0.85 || reduce));
          q.querySelector(".qf")?.classList.toggle("on", r.s >= 3.6 || reduce);
        }
      }
      sparks(emit);
      // 2
      const p2 = prog($("s2"));
      rdos.forEach((r, i) => {
        const k = reduce ? 1 : clamp(p2 * 1.6 - i * 0.11), s = seedR[i];
        const y = (1 - k) * -innerHeight * (innerWidth < 900 ? 0.25 : 0.9);
        r.style.transform = `translate(calc(-50% + ${s.x}px),calc(-50% + ${s.y + y}px)) rotate(${s.r + (1 - k) * 20}deg)`;
        r.style.opacity = String(innerWidth < 900 ? clamp(k * 3) : k > 0 ? 1 : 0);
      });
      pains.forEach((p, i) => p.classList.toggle("on", reduce || p2 > i * 0.2 - 0.02));
      // 3
      const lv = Math.min(5, Math.floor(prog($("s3")) * 6));
      if (lv !== lastLv) { if (lastLv >= 0) { board(lv); tick(1.6); } lastLv = lv; }
      // 4
      const p4 = prog($("s4")), hour = t0 + p4 * (t1 - t0);
      const ct = $("ctime");
      if (ct) ct.textContent = hhmm(Math.min(t1, hour));
      const hand = $("hand"), arc = $("arc");
      if (hand) hand.setAttribute("transform", `rotate(${((hour % 12) / 12) * 360} 100 100)`);
      if (arc) {
        const a0 = ((t0 % 12) / 12) * Math.PI * 2, a1 = a0 + Math.max(0.001, ((Math.min(t1, hour) - t0) / 12) * Math.PI * 2);
        arc.setAttribute("d", `M${100 + Math.sin(a0) * 92} ${100 - Math.cos(a0) * 92} A92 92 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${100 + Math.sin(a1) * 92} ${100 - Math.cos(a1) * 92}`);
      }
      let mi = 0;
      D.times.forEach((t, i) => { if (hour >= t - 0.35) mi = i; });
      if (mi !== lastM) { mcards.forEach((c, i) => c.classList.toggle("on", i === mi)); mks.forEach((k, i) => (k.style.fill = i <= mi ? "#ff5a1f" : "#f4f1ea")); if (lastM >= 0) tick(1.2); lastM = mi; }
      // 5
      const tl = $("tl");
      if (tl && tl.children.length > 1) {
        const p5 = prog($("s5")), dls = tl.children as HTMLCollectionOf<HTMLElement>, n = dls.length;
        const sg = p5 * (n - 1), i5 = Math.min(n - 2, Math.floor(sg)), f5 = sg - i5;
        const e5 = f5 < 0.2 ? 0 : f5 > 0.8 ? 1 : ((t: number) => t * t * (3 - 2 * t))((f5 - 0.2) / 0.6);
        const cn = (i: number) => dls[i].offsetLeft + dls[i].offsetWidth / 2;
        const c5 = cn(i5) + (cn(i5 + 1) - cn(i5)) * (p5 >= 1 ? 1 : e5);
        tl.style.transform = `translateX(${(innerWidth < 900 ? innerWidth / 2 : innerWidth * 0.36) - c5}px)`;
      }
      // 6
      const dy = scrollY - lastY;
      if (!lanesHover) { laneV += (dy * 0.6 + (reduce ? 0 : 0.4) - laneV) * 0.1; laneX += laneV; }
      const l1 = $("ln1"), l2 = $("ln2");
      if (l1 && l2) {
        const w1 = l1.scrollWidth / 3, m = (((laneX % w1) + w1) % w1);
        l1.style.transform = `translateX(${-m}px)`;
        l2.style.transform = `translateX(${-w1 + m}px)`;
      }
      // ticker
      const tk = $("tkr");
      if (tk) { tkx -= reduce ? 0 : 0.5; const tw = tk.scrollWidth / 2; if (-tkx > tw) tkx += tw; tk.style.transform = `translateX(${tkx}px)`; }
      // scroll sound
      lastY = scrollY;
      if (soundOn) { acc += Math.abs(dy); let n = 0; while (acc >= 60 && n < 3) { acc -= 60; tick(); n++; } if (acc > 180) acc = 0; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); off.forEach((f) => f()); };
  }, [data]);
  return null;
}
