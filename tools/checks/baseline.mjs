// Layout baseline (owner, 2026-11-10: "build a complete control system so our change does not affect other places").
//
// capture: records every visible text element and image on every page at 390 / 768 / 1024 / 1440 px (100% zoom,
//          reduced motion so every reveal is in its final state): its text, font size and box. Also records what
//          pixelsnap.ts changed (window.__pixelsnap).
// compare: captures the current build the same way and lists every difference from the approved baseline, per page
//          and width: font size changed, moved more than 2 px, resized more than 2 px, appeared, disappeared.
//          Also fails if pixelsnap changed anything at 100% zoom other than a screen-edge fit.
// Review the list: each difference is either intended (then re-capture the baseline once the owner approves) or a leak.
//
// usage:
//   NODE_PATH=.audit/.node/node_modules node tools/checks/baseline.mjs capture <base-url> <baseline.json>
//   NODE_PATH=.audit/.node/node_modules node tools/checks/baseline.mjs compare <base-url> <baseline.json> [report.json]
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const [mode, base, file, reportFile] = process.argv.slice(2);
if (!/^(capture|compare)$/.test(mode || "") || !base || !file) { console.error("usage: baseline.mjs capture|compare <base-url> <baseline.json> [report.json]"); process.exit(2); }
const PAGES = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/guides/next-gen-traffic/install/", "/guides/next-gen-traffic/nve-compatibility/", "/guides/next-gen-traffic/troubleshooting/", "/devlog/", "/devlog/ikigai-is-now-greystrom/", "/tools/", "/privacy/", "/terms/"];
const WIDTHS = (process.env.WIDTHS || "390,768,1024,1440").split(",").map(Number);

async function capture(only = null, wait = 2000) {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
  const data = {};
  for (const w of WIDTHS) {
    if (only && !only.some((k) => k.endsWith(`@${w}`))) continue;
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: "reduce", ...(w < 768 ? { isMobile: true, hasTouch: true } : {}) });
    await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
    const p = await ctx.newPage();
    for (const path of PAGES) {
      if (only && !only.includes(`${path}@${w}`)) continue;
      await p.goto(base + path, { waitUntil: "load" });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(wait);
      data[`${path}@${w}`] = await p.evaluate(() => {
        const items = {};
        const key = (el) => {
          const parts = [];
          for (let e = el; e && e !== document.body && parts.length < 6; e = e.parentElement) {
            const cls = typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/)[0] : "";
            const sib = e.parentElement ? [...e.parentElement.children].filter((s) => s.tagName === e.tagName).indexOf(e) : 0;
            parts.unshift(`${e.tagName.toLowerCase()}${cls}:${sib}`);
          }
          return parts.join(">");
        };
        for (const el of document.querySelectorAll("body *")) {
          const isImg = el.tagName === "IMG";
          if (!isImg && ![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
          if (el.closest("script, style, noscript, .sr-only, .cursor-blob, .cursor-dot, .cursor-arrow, details:not([open]) > :not(summary)")) continue; // only what a visitor can see
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden") continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          const y = r.top + scrollY;
          items[key(el)] = { t: isImg ? `[img ${(el.currentSrc || el.src).split("/").pop()}]` : el.textContent.trim().replace(/\s+/g, " ").slice(0, 40), fs: isImg ? null : +parseFloat(cs.fontSize).toFixed(2), x: Math.round(r.left), y: Math.round(y), w: Math.round(r.width), h: Math.round(r.height) };
        }
        return { items, snap: window.__pixelsnap || null, height: document.documentElement.scrollHeight };
      });
    }
    await ctx.close();
  }
  await b.close();
  return data;
}

let current = await capture();
if (mode === "capture") {
  fs.writeFileSync(file, JSON.stringify(current));
  const n = Object.values(current).reduce((s, v) => s + Object.keys(v.items).length, 0);
  console.log(`PASS  baseline captured: ${Object.keys(current).length} page/width pairs, ${n} elements -> ${file}`);
  process.exit(0);
}
const approved = JSON.parse(fs.readFileSync(file, "utf8"));
const diffOf = (pw, cur) => {
  const a = approved[pw]?.items || {}, c = cur[pw].items, diffs = [];
  for (const k of Object.keys(c)) {
    const x = a[k], y = c[k];
    if (!x) { diffs.push(`new: "${y.t}"`); continue; }
    const why = [];
    if (x.fs !== y.fs) why.push(`font ${x.fs}->${y.fs}px`);
    if (Math.abs(x.x - y.x) > 2 || Math.abs(x.y - y.y) > 2) why.push(`moved (${y.x - x.x},${y.y - x.y})`);
    if (Math.abs(x.w - y.w) > 2 || Math.abs(x.h - y.h) > 2) why.push(`size ${x.w}x${x.h}->${y.w}x${y.h}`);
    if (x.t !== y.t) why.push(`text "${x.t}" -> "${y.t}"`);
    if (why.length) diffs.push(`"${y.t}": ${why.join(", ")}`);
  }
  for (const k of Object.keys(a)) if (!c[k]) diffs.push(`gone: "${a[k].t}"`);
  for (const ch of (cur[pw].snap?.changes || []).filter((ch) => ch.why !== "fit" && ch.why !== "leading")) diffs.push(`pixelsnap changed "${ch.text}" ${ch.from}->${ch.to} (${ch.why}) at 100% zoom`);
  return diffs;
};
// Re-measure every page that differs after a longer wait; keep only differences seen both times (no timing noise).
const first = Object.keys(current).filter((pw) => diffOf(pw, current).length);
if (first.length) {
  const again = await capture(first, 4000);
  for (const pw of first) {
    const d1 = new Set(diffOf(pw, current));
    current[pw] = { ...again[pw], stable: diffOf(pw, again).filter((d) => d1.has(d)) };
  }
}
const report = [];
let total = 0;
for (const pw of Object.keys(current)) {
  const diffs = current[pw].stable ?? diffOf(pw, current);
  if (diffs.length) { report.push({ where: pw, count: diffs.length, list: diffs }); total += diffs.length; }
}
if (reportFile) fs.writeFileSync(reportFile, JSON.stringify(report, null, 1));
if (!total) { console.log(`PASS  baseline: ${Object.keys(current).length} page/width pairs match the approved layout`); process.exit(0); }
console.log(`FAIL  baseline: ${total} differences on ${report.length} page/width pairs`);
for (const r of report) {
  console.log(`  ${r.where}  (${r.count})`);
  for (const d of r.list.slice(0, 8)) console.log(`     ${d}`);
  if (r.list.length > 8) console.log(`     ... ${r.list.length - 8} more`);
}
process.exit(1);
