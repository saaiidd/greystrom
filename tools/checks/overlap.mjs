// Overlap check (owner request, 2026-11-09): no visible text may overlap other visible text or the pixel wordmark,
// on any page, at the four QA widths plus short laptop windows, at every scroll position.
// It measures real text line boxes (Range rects of text nodes) and the wordmark letters, skips invisible things
// (cumulative opacity < .05, visibility hidden, display none), and skips fixed UI (nav, cursor, progress) except at
// the top of the page, where the nav must not collide with the hero either.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/overlap.mjs [base] [outJson]
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright-core");

const base = process.argv[2] || "http://127.0.0.1:4600";
const out = process.argv[3] || ".audit/overlap.json";
const VIEWPORTS = (process.env.VIEWPORTS || "1440x900,1024x768,768x1024,390x844,1040x552,1280x640").split(",").map((v) => v.split("x").map(Number));
const PAGES = (process.env.PAGES || "/,/mods/next-gen-traffic/,/devlog/,/devlog/ikigai-is-now-greystrom/,/guides/,/guides/next-gen-traffic/install/,/guides/next-gen-traffic/nve-compatibility/,/guides/next-gen-traffic/troubleshooting/,/tools/,/about/,/privacy/,/terms/,/missing-page/").split(",");

function collect(includeFixed) {
  const visibleChain = (el) => {
    let op = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden") return false;
      op *= parseFloat(s.opacity);
      if (op < 0.05) return false;
      if (!includeFixed && s.position === "fixed") return false;
      if (e.classList.contains("sr-only")) return false;
    }
    return true;
  };
  const label = (el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : ""} "${(el.textContent || "").trim().slice(0, 28)}"`;
  const boxes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript,title") || !visibleChain(el)) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    for (const b of r.getClientRects()) {
      if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue;
      boxes.push({ el, who: label(el), l: b.left, t: b.top, r: b.right, b: b.bottom });
    }
  }
  for (const el of document.querySelectorAll(".wordmark__letter, .footer__wm-letter")) {
    if (!visibleChain(el)) continue;
    const b = el.getBoundingClientRect();
    if (b.width < 2 || b.bottom < 0 || b.top > innerHeight) continue;
    boxes.push({ el, who: "wordmark letter (" + (el.closest(".footer__wm") ? "footer" : "hero/nav") + ")", l: b.left, t: b.top, r: b.right, b: b.bottom });
  }
  const hits = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const A = boxes[i], B = boxes[j];
    if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
    const w = Math.min(A.r, B.r) - Math.max(A.l, B.l), h = Math.min(A.b, B.b) - Math.max(A.t, B.t);
    if (w > 2 && h > 2) hits.push(`${A.who}  ×  ${B.who}  (${Math.round(w)}×${Math.round(h)} px)`);
  }
  return [...new Set(hits)];
}

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const results = [];
for (const [w, h] of VIEWPORTS) {
  for (const p of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
    await page.goto(base + p, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1600);
    const found = new Set();
    (await page.evaluate(collect, true)).forEach((x) => found.add(`top: ${x}`));
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = Math.round(h * 0.6); y < total; y += Math.round(h * 0.6)) {
      await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
      await page.waitForTimeout(700);
      (await page.evaluate(collect, false)).forEach((x) => found.add(`y${y}: ${x}`));
    }
    results.push({ viewport: `${w}x${h}`, page: p, overlaps: [...found] });
    if (found.size) console.log(`OVERLAP ${w}x${h} ${p}: ${found.size}\n  ` + [...found].slice(0, 6).join("\n  "));
    await ctx.close();
  }
}
await browser.close();
const bad = results.filter((r) => r.overlaps.length);
fs.writeFileSync(out, JSON.stringify({ viewports: VIEWPORTS.map((v) => v.join("x")), pages: PAGES.length, failing: bad.length, results }, null, 2));
console.log(`${bad.length ? "FAIL" : "PASS"}  overlap: ${PAGES.length} pages × ${VIEWPORTS.length} viewports, ${bad.length} page/viewport combos with overlapping text -> ${out}`);
process.exit(bad.length ? 1 : 0);
