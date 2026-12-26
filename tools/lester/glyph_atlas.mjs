// Render the glyph atlas the face generator matches against: every printable ASCII glyph (33-126) of the font the
// 404 draws its face with (JetBrains Mono 500, /public/fonts/JetBrainsMono-500.woff2), in Chrome, with the SAME
// canvas call the page uses (font `500 <cellW/0.6>px`, textBaseline "middle", glyph at the cell's left edge,
// vertical centre of the cell), in the page's ink colour (Skia picks the text anti-aliasing mask by fill luminance),
// at SCALE x the reference cell size, so the anti-aliasing is Chrome's own. Coverage = the alpha channel.
// usage: node tools/lester/glyph_atlas.mjs   (needs playwright-core in .audit/.node, Chrome)
// Output: tools/lester/atlas.json  { scale, cellW, cellH, w, h, chars, data: base64 uint8 coverage, w*h per glyph }
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(path.join(ROOT, ".audit", ".node", "package.json"));
const { chromium } = require("playwright-core");
const CHROME = process.env.CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const lester = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "lester.json"), "utf8"));
const grid = lester.grid, ink = lester.colors.ink;
const SCALE = 4;
const font = fs.readFileSync(path.join(ROOT, "public", "fonts", "JetBrainsMono-500.woff2")).toString("base64");
const chars = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join("");

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:500}</style><p style="font:500 20px 'JetBrains Mono'">x</p>`);
const out = await page.evaluate(async ({ chars, cellW, cellH, SCALE, ink }) => {
  await document.fonts.load('500 20px "JetBrains Mono"', chars);
  const cw = cellW * SCALE, ch = cellH * SCALE;
  const w = Math.round(cw), h = Math.round(ch);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.font = `500 ${cw / 0.6}px "JetBrains Mono"`; x.textBaseline = "middle"; x.fillStyle = ink;
  const bytes = [];
  for (const g of chars) {
    x.clearRect(0, 0, w, h); x.fillText(g, 0, ch / 2);
    const d = x.getImageData(0, 0, w, h).data;
    for (let i = 3; i < d.length; i += 4) bytes.push(d[i]);
  }
  const fontOk = document.fonts.check('500 20px "JetBrains Mono"', chars);
  return { w, h, bytes, fontOk };
}, { chars, cellW: grid.cellW, cellH: grid.cellH, SCALE, ink });
await browser.close();
if (!out.fontOk) console.warn("warning: JetBrains Mono does not cover every glyph; the page falls back the same way");
const data = Buffer.from(Uint8Array.from(out.bytes)).toString("base64");
fs.writeFileSync(path.join(ROOT, "tools", "lester", "atlas.json"), JSON.stringify({ font: "JetBrains Mono 500", ink, scale: SCALE, cellW: grid.cellW, cellH: grid.cellH, w: out.w, h: out.h, chars, data }));
console.log(`atlas: ${chars.length} glyphs, ${out.w}x${out.h} px each at ${SCALE}x, font coverage ok: ${out.fontOk}`);
