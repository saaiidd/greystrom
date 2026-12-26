// Per-cell TEMPLATE MATCHING of the reference ASCII face, run inside Chrome so the candidate glyphs are rendered
// exactly as the 404 page draws them (same font, size, canvas call, sub-pixel position, anti-aliasing and ink colour).
// usage: python tools/lester/build_lester.py && node tools/lester/match_faces.mjs
//   (build_lester.py measures the grid, colours, timeline; this script then writes faces[] and glyphs{} into
//    src/data/lester.json). Needs playwright-core in .audit/.node and Chrome.
//
// For each face keyframe (the reference frames that hold that face are averaged, grayscale):
//   * every printable ASCII glyph (33-126) is drawn into a 640x576 canvas at every cell of the grid
//     (x0 + c*cellW, y0 + r*cellH + cellH/2, textBaseline "middle"), 6 interleaved passes (rows mod 2, columns
//     mod 3) so a glyph's spill never meets its neighbour's window, then blurred (canvas filter blur(BLUR px)), the H.264 reference's
//     softness (only for the comparison: the page draws the glyphs crisp);
//   * per cell: brightness k = (light of the reference pixels whose centre lies in the cell) / (the glyph's total
//     light) (energy-preserving, capped at the ink: alpha <= 1); error over the cell's pixel window grown by 2 px,
//     ||ref - bg - k * glyph||^2; the empty cell's error
//     is ||ref - bg||^2. The cell takes the glyph with the smallest error, alpha = k / (ink - bg), quantised to
//     ALPHA_LEVELS steps (one base-36 digit per cell);
//   * red-glow cells (glasses, guns): mean R - (G+B)/2 over the cell > 7.
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(path.join(ROOT, ".audit", ".node", "package.json"));
const { chromium } = require("playwright-core");
const CHROME = process.env.CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const REF = `${os.homedir()}/Desktop/GREYSTROM_BRAND/website_refs/404_lester/frames_mp4`;
const OUT = path.join(ROOT, "src", "data", "lester.json");
const ALPHA_LEVELS = 8, DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz", BLUR = 0.7;

const L = JSON.parse(fs.readFileSync(OUT, "utf8"));
const keys = L.faces.map((f) => f.from);
const holds = keys.map((k, i) => Array.from({ length: (keys[i + 1] ?? L.timeline.flash) - k }, (_, j) => k + j));
const font = fs.readFileSync(path.join(ROOT, "public", "fonts", "JetBrainsMono-500.woff2")).toString("base64");
const png = (k) => "data:image/png;base64," + fs.readFileSync(path.join(REF, `m${String(k + 1).padStart(3, "0")}.png`)).toString("base64");

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:500}</style>`);
const t0 = Date.now();
const res = await page.evaluate(async ({ grid, colors, holds, pngs, ALPHA_LEVELS, DIGITS, BLUR }) => {
  const chars = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
  await document.fonts.load('500 20px "JetBrains Mono"', chars.join(""));
  const W = 640, H = 576;
  const lum = (h) => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0) / 3;
  const bg = lum(colors.bg), inkL = lum(colors.ink), kmax = inkL - bg;
  const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = src; });
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d", { willReadFrequently: true });
  const { cellW: cw, cellH: ch, x0, y0, cols, rows } = grid;
  // pixel window of each cell, grown by 2 px so the blurred glyph's light is all counted (energy-preserving fit)
  const win = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const xa = Math.max(0, Math.floor(x0 + c * cw) - 2), xb = Math.min(W, Math.ceil(x0 + (c + 1) * cw) + 2);
    const ya = Math.max(0, Math.floor(y0 + r * ch) - 2), yb = Math.min(H, Math.ceil(y0 + (r + 1) * ch) + 2);
    win.push([xa, xb, ya, yb]);
  }
  // Glyph windows, rendered once (they do not depend on the keyframe): for every glyph, 6 interleaved passes (rows
  // mod 2 x columns mod 3, so the grown windows of cells drawn together never overlap); each
  // pass is drawn crisp, then composited through the blur filter once (a per-fillText filter is far too slow).
  const n = rows * cols;
  const off = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) { const [xa, xb, ya, yb] = win[i]; off[i + 1] = off[i] + (xb - xa) * (yb - ya); }
  const crisp = document.createElement("canvas"); crisp.width = W; crisp.height = H;
  const cx = crisp.getContext("2d");
  cx.font = `500 ${cw / 0.6}px "JetBrains Mono"`; cx.textBaseline = "middle"; cx.fillStyle = colors.ink;
  const G = chars.map(() => new Uint8Array(off[n]));
  for (let g = 0; g < chars.length; g++) {
    for (let pr = 0; pr < 2; pr++) for (let pc = 0; pc < 3; pc++) {
      cx.clearRect(0, 0, W, H);
      for (let r = pr; r < rows; r += 2) for (let c = pc; c < cols; c += 3) cx.fillText(chars[g], x0 + c * cw, y0 + r * ch + ch / 2);
      x.clearRect(0, 0, W, H); x.filter = `blur(${BLUR}px)`; x.drawImage(crisp, 0, 0); x.filter = "none";
      const d = x.getImageData(0, 0, W, H).data;
      for (let r = pr; r < rows; r += 2) for (let c = pc; c < cols; c += 3) {
        const i = r * cols + c; const [xa, xb, ya, yb] = win[i]; let o = off[i];
        for (let y = ya; y < yb; y++) for (let xx = xa; xx < xb; xx++) G[g][o++] = d[(y * W + xx) * 4 + 3];
      }
    }
  }
  const faces = [];
  for (let fi = 0; fi < holds.length; fi++) {
    // reference: mean of the frames holding this face
    const gray = new Float32Array(W * H), red = new Float32Array(W * H);
    for (const src of pngs[fi]) {
      const im = await load(src); x.clearRect(0, 0, W, H); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, W, H).data;
      for (let i = 0, p = 0; i < d.length; i += 4, p++) { gray[p] += (d[i] + d[i + 1] + d[i + 2]) / 3; red[p] += d[i] - (d[i + 1] + d[i + 2]) / 2; }
    }
    for (let p = 0; p < gray.length; p++) { gray[p] = gray[p] / pngs[fi].length - bg; red[p] /= pngs[fi].length; }
    const bestErr = new Float64Array(n), bestG = new Int16Array(n).fill(-1), bestK = new Float32Array(n);
    const sBB = new Float64Array(n), sB = new Float64Array(n);
    const Bw = new Float32Array(off[n]);
    for (let i = 0; i < n; i++) {
      const [xa, xb, ya, yb] = win[i]; let bb = 0, o = off[i];
      for (let y = ya; y < yb; y++) for (let xx = xa; xx < xb; xx++) { const v = gray[y * W + xx]; Bw[o++] = v; bb += v * v; }
      // the cell's own light: pixels whose centre lies in the cell (an exact partition of the frame among cells),
      // so light spilling in from neighbouring reference glyphs is not counted twice
      const r = Math.floor(i / cols), c = i % cols; let b1 = 0;
      const pxa = Math.ceil(x0 + c * cw - 0.5), pxb = Math.ceil(x0 + (c + 1) * cw - 0.5);
      const pya = Math.ceil(y0 + r * ch - 0.5), pyb = Math.ceil(y0 + (r + 1) * ch - 0.5);
      for (let y = Math.max(0, pya); y < Math.min(H, pyb); y++) for (let xx = Math.max(0, pxa); xx < Math.min(W, pxb); xx++) b1 += gray[y * W + xx];
      sBB[i] = bb; sB[i] = Math.max(0, b1); bestErr[i] = bb;
    }
    for (let g = 0; g < chars.length; g++) {
      const Gg = G[g];
      for (let i = 0; i < n; i++) {
        if (sB[i] <= 0) continue;
        let gs = 0, gg = 0, bgp = 0;
        for (let o = off[i], e = off[i + 1]; o < e; o++) { const a = Gg[o] / 255; if (!a) continue; gs += a; gg += a * a; bgp += a * Bw[o]; }
        if (gs <= 0) continue;
        const k = Math.min(sB[i] / gs, kmax);
        const e = sBB[i] - 2 * k * bgp + k * k * gg;
        if (e < bestErr[i]) { bestErr[i] = e; bestG[i] = g; bestK[i] = k; }
      }
    }
    // assemble text + alpha digits + red runs
    const text = [], lv = [], redFlat = new Uint8Array(n);
    let err = 0;
    for (let r = 0; r < rows; r++) {
      let t = "", l = "";
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c; err += bestErr[i];
        const q = bestG[i] < 0 ? 0 : Math.min(ALPHA_LEVELS, Math.round((bestK[i] / kmax) * ALPHA_LEVELS));
        if (q === 0) { t += " "; l += " "; continue; }
        t += chars[bestG[i]]; l += DIGITS[q];
        const xa = Math.round(x0 + c * cw), xb = Math.round(x0 + (c + 1) * cw), ya = Math.round(y0 + r * ch), yb = Math.round(y0 + (r + 1) * ch);
        let rs = 0, cnt = 0;
        for (let y = ya; y < yb; y++) for (let xx = xa; xx < xb; xx++) { rs += red[y * W + xx]; cnt++; }
        redFlat[i] = cnt && rs / cnt > 7 ? 1 : 0;
      }
      const tt = t.replace(/\s+$/, "");
      text.push(tt); lv.push(l.slice(0, tt.length));
    }
    const runs = []; for (let i = 0; i < n;) { if (redFlat[i]) { let j = i; while (j < n && redFlat[j]) j++; runs.push([i, j - i]); i = j; } else i++; }
    faces.push({ text: text.join("\n"), lv: lv.join("\n"), red: runs, err });
  }
  return faces;
}, { grid: L.grid, colors: L.colors, holds, pngs: holds.map((h) => h.map(png)), ALPHA_LEVELS, DIGITS, BLUR });
await browser.close();

L.faces = res.map((f, i) => ({ from: keys[i], text: f.text, lv: f.lv, red: f.red }));
L.glyphs = { method: "per-cell template matching in Chrome (tools/lester/match_faces.mjs): every printable ASCII glyph drawn at each cell's exact position, blurred like the video for the comparison, energy-preserving brightness fit capped at the ink", font: "JetBrains Mono 500", alphaLevels: ALPHA_LEVELS, digits: DIGITS, blurPx: BLUR };
fs.writeFileSync(OUT, JSON.stringify(L));
console.log(`matched ${res.length} keyframes in ${((Date.now() - t0) / 1000).toFixed(1)} s; error per keyframe (1e6):`, res.map((f) => (f.err / 1e6).toFixed(2)).join(" "), `; lester.json ${fs.statSync(OUT).size} bytes`);
