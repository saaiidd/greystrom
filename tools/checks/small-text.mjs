// Small-text inventory: every visible text element whose rendered font size is under a floor, per page and window size.
// Owner, 2026-11-10: "some sections' fonts look extra small". Laptop windows are short (browser bars eat height), and the
// root size follows the window height on desktop, so text shrinks there; this lists exactly what gets too small.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/small-text.mjs [base] [floorPx=14]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.argv[2] || "http://127.0.0.1:4610";
const floor = Number(process.argv[3] || 14);
const pages = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/guides/next-gen-traffic/install/", "/devlog/", "/privacy/"];
// Common real windows: 1366x657 and 1536x730 (Windows laptops at 100% / 125% with browser bars), 1440x900, 1920x950, phones.
const sizes = [[1366, 657], [1536, 730], [1440, 900], [1920, 950], [390, 844]];
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const found = new Map(); // selector -> {min, max, text, where:Set}
for (const [w, h] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(w < 768 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
  const p = await ctx.newPage();
  for (const path of pages) {
    await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(600);
    const rows = await p.evaluate((floor) => {
      const out = [];
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
      for (const el of document.querySelectorAll("body *")) {
        if (el.closest("[aria-hidden='true'], .sr-only, script, style, svg, noscript, .draft-note, .pending")) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
        if (!own) continue;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) continue;
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const fs = parseFloat(cs.fontSize);
        if (fs >= floor) continue;
        const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "";
        const sel = (el.parentElement?.className && typeof el.parentElement.className === "string" ? "." + el.parentElement.className.trim().split(/\s+/)[0] + " > " : "") + el.tagName.toLowerCase() + cls;
        out.push({ sel, fs: Math.round(fs * 10) / 10, text: el.textContent.trim().slice(0, 50), root: Math.round(root * 10) / 10 });
      }
      return out;
    }, floor);
    for (const r of rows) {
      const k = r.sel;
      const e = found.get(k) || { min: 99, max: 0, text: r.text, where: new Set() };
      e.min = Math.min(e.min, r.fs); e.max = Math.max(e.max, r.fs); e.where.add(`${path}@${w}x${h}(root ${r.root})`);
      found.set(k, e);
    }
  }
  await ctx.close();
}
await b.close();
const list = [...found.entries()].sort((a, b) => a[1].min - b[1].min);
console.log(`${list.length} element types render under ${floor}px somewhere:`);
for (const [k, e] of list) console.log(`${String(e.min).padStart(5)}-${String(e.max).padEnd(5)} ${k.padEnd(48)} "${e.text}"  [${[...e.where].slice(0, 3).join(", ")}${e.where.size > 3 ? ` +${e.where.size - 3}` : ""}]`);
