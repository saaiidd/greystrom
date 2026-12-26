// Contact sheet for the doctor report: every page at the four QA widths, top of the page, one PNG each.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/doctor-sheet.mjs [base] [outDir]
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.argv[2] || "http://127.0.0.1:4600";
const out = process.argv[3] || ".audit/sheet";
fs.mkdirSync(out, { recursive: true });
const PAGES = ["/", "/mods/next-gen-traffic/", "/devlog/", "/guides/", "/guides/next-gen-traffic/install/", "/tools/", "/about/", "/privacy/", "/missing-page/"];
const SIZES = [[1440, 900], [1024, 768], [768, 1024], [390, 844]];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
let n = 0;
for (const [w, h] of SIZES) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
  const p = await ctx.newPage();
  for (const path of PAGES) {
    await p.goto(base + path, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(1500);
    const name = `${(path.replace(/\//g, " ").trim() || "home").replace(/\s+/g, "-")}-${w}`;
    await p.screenshot({ path: `${out}/${name}.png` });
    n++;
  }
  await ctx.close();
}
await b.close();
console.log(`PASS  sheet: ${n} screenshots -> ${out}`);
