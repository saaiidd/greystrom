// 404 "Lester screen": one clock drives the whole 49-frame reference sequence (22 fps), then a quiet loop.
// The face is live text: lester.json holds, per face keyframe, one character grid and one alpha-digit grid, found
// by per-cell template matching of the MP4 frames against this font, in Chrome (tools/lester/match_faces.mjs); each character
// is drawn into the canvas in its cell, in the ink colour, at its alpha. The DOM holds the box, label and links (the HTML is the final state).
// Check hooks (tools/checks/lester-frames.mjs): ?seek=<s> starts paused at <s>; window.__lesterSeek(t)
// pauses and renders time t synchronously, returning the state; window.__lesterReady.
import { colors as C, faces, glyphs, grid, rects, flash, greenNoise, timeline as T } from "../data/lester.json";
import { notFound } from "../data/pages";

type Band = { r: number[]; c: string; c2?: string; ghost?: string; dx?: number };
type State = { t: number; frame: number; phase: string; label: string; fill: number; rects: number };
declare global {
  interface Window { __lesterSeek?: (t: number) => State; __lesterReady?: boolean }
}

const W = 640, H = 576;
const FPS = T.fps, N = T.frames;
const FINAL_T = N / FPS; // 2.227 s: from here only the background moves
const COL = C as Record<string, string>;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => { const [r, g, b] = rgb(h); return (r + g + b) / 3; };
const hash = (a: number, b: number) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};
const keyFor = (k: number) => { let i = 0; for (let j = 0; j < faces.length; j++) if (faces[j].from <= k) i = j; return i; };

const root = document.querySelector<HTMLElement>("[data-lester]");
if (root) void init(root);

async function init(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-lester-canvas]")!;
  const stage = root.querySelector<HTMLElement>("[data-lester-stage]")!;
  const labelEl = root.querySelector<HTMLElement>("[data-lester-label]")!;
  const ctx = canvas.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seekQ = new URLSearchParams(location.search).get("seek");

  const css = getComputedStyle(root);
  const ink = css.getPropertyValue("--ink").trim() || C.ink;
  const redInk = css.getPropertyValue("--red-ink").trim() || C.redInk;

  // Fonts first, so the face is measured and drawn in JetBrains Mono (bounded wait).
  await Promise.race([
    Promise.all([document.fonts.load('500 12px "JetBrains Mono"', "Ab@#"), document.fonts.load('16px "Greystrom Pixel"', "SEARCHING")]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  root.dataset.js = "";

  // ---- per-cell alpha: the digit at the same position in `lv` (alpha = digit / alphaLevels)
  const faceLv = faces.map((f) => f.lv.split("\n"));
  const faceRows = faces.map((f) => f.text.split("\n"));
  const redMasks = faces.map((f) => {
    const m = new Uint8Array(grid.cols * grid.rows);
    for (const [s, n] of f.red) m.fill(1, s, s + n);
    return m;
  });

  // ---- geometry: stage (640x576 reference px) inside the full-viewport canvas
  let dpr = 1, vw = 0, vh = 0, s = 1, ox = 0, oy = 0;
  let faceCache: (HTMLCanvasElement | null)[] = [];
  let tintCache = new Map<string, HTMLCanvasElement>();
  function measure() {
    const r = stage.getBoundingClientRect(), rr = root.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    vw = rr.width; vh = rr.height; s = r.width / W; ox = r.left - rr.left; oy = r.top - rr.top;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    faceCache = faces.map(() => null); tintCache = new Map();
  }
  const X = (x: number) => (x <= -1 ? 0 : x >= 641 ? canvas.width : (ox + x * s) * dpr);
  const Y = (y: number) => (y <= -1 ? 0 : y >= 577 ? canvas.height : (oy + y * s) * dpr);

  // The face canvas sits on a whole device pixel (fx, fy); each glyph is drawn at its exact sub-pixel position
  // ox + (x0 + col*cellW)*s, the same position the matcher (tools/lester/match_faces.mjs) rendered it at, so at the
  // reference's own size the page draws exactly the glyph images that were matched against the video.
  let fx = 0, fy = 0, fdx = 0, fdy = 0;
  function faceCanvas(i: number) {
    const hit = faceCache[i]; if (hit) return hit;
    const cw = grid.cellW * s * dpr, chh = grid.cellH * s * dpr;
    const ax = (ox + grid.x0 * s) * dpr, ay = (oy + grid.y0 * s) * dpr;
    fx = Math.floor(ax); fy = Math.floor(ay); fdx = ax - fx; fdy = ay - fy;
    const c = document.createElement("canvas");
    c.width = Math.ceil(grid.cols * cw) + 4; c.height = Math.ceil(grid.rows * chh) + 4;
    const x = c.getContext("2d")!;
    x.font = `500 ${cw / 0.6}px "JetBrains Mono"`; x.textBaseline = "middle";
    const rows = faceRows[i], lvs = faceLv[i], red = redMasks[i];
    let fill = "";
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let col = 0; col < row.length; col++) {
        const ch = row[col]; if (ch === " ") continue;
        const a = glyphs.digits.indexOf(lvs[r][col]) / glyphs.alphaLevels;
        if (!(a > 0)) continue;
        const want = red[r * grid.cols + col] ? redInk : ink;
        if (want !== fill) { x.fillStyle = want; fill = want; }
        x.globalAlpha = Math.min(1, a);
        x.fillText(ch, fdx + col * cw, fdy + r * chh + chh / 2);
      }
    }
    faceCache[i] = c; return c;
  }
  function tinted(i: number, color: string) {
    const key = i + color; const hit = tintCache.get(key); if (hit) return hit;
    const src = faceCanvas(i); const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d")!; x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    tintCache.set(key, c); return c;
  }
  function drawFace(img: HTMLCanvasElement, alpha: number, dx = 0) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, fx + Math.round(dx * s * dpr), fy);
    ctx.globalAlpha = 1;
  }

  // Rain: ~35 faint 1 px vertical lines per 640 px (measured), set re-seeded every 6 frames, flicker per frame.
  function drawRain(f: number, strength: number) {
    const x0 = -ox / s, span = vw / s, count = Math.round((span * T.rainLines) / W), epoch = Math.floor(f / 6);
    const lw = Math.max(1, Math.round(s * dpr));
    ctx.fillStyle = C.rain;
    for (let i = 0; i < count; i++) {
      const xr = hash(epoch, i * 3), ar = hash(epoch, i * 3 + 1), sr = hash(epoch, i * 3 + 2);
      const a = (0.22 + 0.3 * ar) * (0.7 + 0.6 * hash(f, i)) * strength;
      const x = Math.floor(X(x0 + xr * span));
      const y0 = sr < 0.7 ? 0 : sr * canvas.height * 0.6, y1 = sr < 0.7 ? canvas.height : y0 + canvas.height * 0.5;
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillRect(x, y0, lw, y1 - y0);
    }
    ctx.globalAlpha = 1;
  }
  function drawBands(bands: Band[], ghostFace: number, ghostAlpha: number) {
    for (const b of bands) {
      const [x0, y0, x1, y1] = b.r; const X0 = X(x0), Y0 = Y(y0), X1 = X(x1), Y1 = Y(y1);
      if (b.c2) { const g = ctx.createLinearGradient(0, Y0, 0, Y1); g.addColorStop(0, COL[b.c]); g.addColorStop(1, COL[b.c2]); ctx.fillStyle = g; }
      else ctx.fillStyle = COL[b.c];
      ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      if (b.ghost) {
        ctx.save(); ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, Y1 - Y0); ctx.clip();
        drawFace(tinted(ghostFace, COL[b.ghost]), ghostAlpha, b.dx || 0); ctx.restore();
      }
    }
  }
  function drawRects(k: number) {
    const lw = (w: number) => Math.max(1, Math.round(w * s * dpr));
    rects.forEach((rc, i) => {
      if (k < (i === 0 ? T.rect1 : T.rect2)) return;
      const [x0, y0, x1, y1] = rc.r;
      const w = lw(rc.line), X0 = Math.round(X(x0)), Y0 = Math.round(Y(y0)), X1 = Math.round(X(x1)), Y1 = Math.round(Y(y1));
      if (rc.fill) { ctx.fillStyle = C.bgDim; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
      ctx.fillStyle = COL[rc.c];
      ctx.fillRect(X0, Y0 - w / 2, X1 - X0, w); ctx.fillRect(X0, Y1 - w / 2, X1 - X0, w);
      ctx.fillRect(X0 - w / 2, Y0, w, Y1 - Y0); ctx.fillRect(X1 - w / 2, Y0, w, Y1 - Y0);
    });
  }

  // ---- one frame of the timeline
  let lastKey = "";
  function render(t: number): State {
    const f = Math.max(0, Math.floor(t * FPS + 1e-6));
    const k = Math.min(f, N - 1), final = f >= N;
    const last = faces.length - 1;
    let phase = "run", label = notFound.found, fillV = 1, lb = 1;
    if (k < T.flash) { phase = "run"; label = notFound.searching + ".".repeat(T.dots[k]); fillV = T.fill[k]; lb = T.bright[k]; }
    else if (k === T.flash) phase = "flash";
    else if (k === T.green) phase = "green";
    else if (final) phase = "final";
    else phase = k < T.dim ? "after" : "dim";
    const rectCount = k >= T.rect2 ? 2 : k >= T.rect1 ? 1 : 0;

    // DOM (only on change)
    const domKey = `${phase}|${label}|${fillV}|${lb}`;
    if (domKey !== lastKey) {
      lastKey = domKey;
      root.dataset.phase = phase === "green" ? "flash" : phase === "dim" ? "after" : phase;
      if (phase === "run") root.dataset.searching = ""; else delete root.dataset.searching;
      if (labelEl.textContent !== label) labelEl.textContent = label;
      root.style.setProperty("--fill", String(fillV));
      root.style.setProperty("--lb", String(lb));
    }

    // canvas
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.fillStyle = k > T.green ? C.bgDim : C.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (phase === "flash") {
      drawFace(faceCanvas(last), T.faceFlash, T.faceFlashDx);
      drawRain(f, 1);
      drawBands(flash as Band[], last, T.ghostFlash);
    } else if (phase === "green") {
      drawBands(greenNoise as Band[], last, T.ghostGreen);
    } else if (phase === "run") {
      drawFace(faceCanvas(keyFor(k)), 1);
      drawRain(f, 1);
    } else {
      drawRects(k);
      let a = phase === "after" ? T.faceAfter : T.faceDim;
      if (phase !== "after") a *= 0.8 + 0.4 * hash(Math.floor(f / 2), 77) + (hash(Math.floor(f / 5), 91) > 0.92 ? 0.5 : 0);
      drawFace(faceCanvas(last), a);
      drawRain(f, phase === "after" ? 1.4 : T.rainDim);
    }
    return { t, frame: k, phase, label, fill: fillV, rects: rectCount };
  }

  // ---- clock
  let paused = seekQ !== null || reduced;
  let tPaused = reduced ? FINAL_T + 1 : Number(seekQ) || 0;
  const t0 = performance.now();
  const now = () => (paused ? tPaused : (performance.now() - t0) / 1000);
  let lastF = -1;
  function tick() {
    const t = now(), f = Math.floor(t * FPS + 1e-6);
    if (f !== lastF) { lastF = f; render(t); }
    if (!paused) requestAnimationFrame(tick);
  }
  measure();
  new ResizeObserver(() => { measure(); render(now()); }).observe(root);
  window.__lesterSeek = (t: number) => { paused = true; tPaused = t; lastF = Math.floor(t * FPS + 1e-6); return render(t); };
  render(now());
  document.documentElement.removeAttribute("data-lester-boot");
  window.__lesterReady = true;
  if (!paused) requestAnimationFrame(tick);
}
