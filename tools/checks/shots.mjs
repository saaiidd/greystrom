// Full-page screenshots of every page at the four QA widths, ours next to the reference build where a page maps.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/shots.mjs <oursBase> <outDir> [refBase]
// Scrolls each page top to bottom first so scroll-triggered reveals settle, then captures the full page.
import { createRequire } from "node:module";
// ESM ignores NODE_PATH, so load playwright-core through require (which honours it).
const { chromium } = createRequire(import.meta.url)("playwright-core");
import fs from "node:fs";
import path from "node:path";

const [ours = "http://127.0.0.1:4600", out = ".audit/shots", ref = "http://127.0.0.1:4321"] = process.argv.slice(2);
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(",").map((w) => [Number(w), Number(w) < 768 ? 844 : 900]) : [[1440, 900], [1024, 768], [768, 1024], [390, 844]];
// [name, our path, reference path or null]
const PAGES = [
  ["home", "/", "/"], ["ngt", "/mods/next-gen-traffic/", "/kiln/"],
  ["join", null], ["devlog", "/devlog/", null], ["post", "/devlog/ikigai-is-now-greystrom/", "/privacy/"],
  ["guides", "/guides/", null], ["guide", "/guides/next-gen-traffic/install/", "/privacy/"], ["tools", "/tools/", null], ["about", "/about/", "/about/"],
  ["privacy", "/privacy/", "/privacy/"], ["terms", "/terms/", "/terms/"],
];
const only = process.env.PAGES ? process.env.PAGES.split(",") : null;
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME });
async function shoot(url, file, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  // Every visit counts as a repeat visit, so the reference's boot screen doesn't cover the capture.
  await page.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); localStorage.setItem("consent", "declined"); } catch {} });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += Math.round(h * 0.8)) {
    await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
    await page.waitForTimeout(260);
  }
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: file, fullPage: true });
  await ctx.close();
}
for (const [name, p, r] of PAGES) {
  if (only && !only.includes(name)) continue;
  for (const [w, h] of WIDTHS) {
    await shoot(ours + p, path.join(out, `${name}-${w}-ours.png`), w, h);
    if (r && ref !== "-") await shoot(ref + r, path.join(out, `${name}-${w}-ref.png`), w, h);
    process.stdout.write(`${name}@${w} `);
  }
}
await browser.close();
console.log("\ndone ->", out);
