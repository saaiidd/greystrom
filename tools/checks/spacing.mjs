// Squashed text (owner, 2026-11-10/11: "they look squashed", "very near"). Two measurable kinds, on every page at
// 390 / 768 / 1024 / 1440 px and at 125% zoom on desktop:
//   lines:   text that wraps onto 2+ lines with line-height under 1.2x its font size (pixel letters fill the whole
//            em, so lines at 1.0 touch).
//   crowded: two pieces of text side by side (same row) whose actual letters are less than 8 px apart, e.g. a
//            requirement label running into its value.
// Measures the letters themselves (text ranges), not element boxes. Only visible text.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/spacing.mjs [base] [--quick]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "http://127.0.0.1:4700";
const quick = process.argv.includes("--quick");
const PAGES = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/guides/next-gen-traffic/install/", "/guides/next-gen-traffic/nve-compatibility/", "/guides/next-gen-traffic/troubleshooting/", "/devlog/", "/devlog/ikigai-is-now-greystrom/", "/tools/", "/privacy/", "/terms/"];
const RUNS = quick ? [[390, 1], [1440, 1]] : [[390, 1], [768, 1], [1024, 1], [1440, 1], [1440, 1.25]];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const found = new Map();
for (const [w, dpr] of RUNS) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: dpr, reducedMotion: "reduce", ...(w < 768 ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
  const p = await ctx.newPage();
  for (const path of PAGES) {
    await p.goto(base + path, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1500);
    const hits = await p.evaluate(() => {
      const out = [];
      const name = (el) => el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "");
      // the phone menu panel is clipped away while closed (not visible to checkVisibility)
      const menuClosed = innerWidth < 768 && !document.documentElement.classList.contains("nav-open");
      const hidden = (el) => (menuClosed && el.closest(".nav__menu")) || el.closest("[hidden], dialog:not([open]), details:not([open]) > :not(summary), .sr-only, [aria-hidden='true'], .nav__menu:not(.is-open) .mega, .mega:not(.is-open)");
      const blocks = [];
      for (const el of document.querySelectorAll("body *")) {
        if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
        if (hidden(el)) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
        if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; // invisible through a parent (closed menus)
        const range = document.createRange(); range.selectNodeContents(el);
        const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
        if (!rects.length) continue;
        const fs = parseFloat(cs.fontSize), lh = cs.lineHeight === "normal" ? fs * 1.2 : parseFloat(cs.lineHeight);
        // lines: distinct line tops within this element's own text
        const tops = [...new Set(rects.map((r) => Math.round(r.top)))];
        if (tops.length > 1 && lh / fs < 1.2) out.push({ kind: "lines", key: name(el), text: el.textContent.trim().slice(0, 30), detail: `${tops.length} lines at line-height ${(lh / fs).toFixed(2)}` });
        if (/^(inline)$/.test(cs.display)) continue; // side-by-side check is for blocks (labels, cells, columns)
        const L = Math.min(...rects.map((r) => r.left)), R = Math.max(...rects.map((r) => r.right)), T = Math.min(...rects.map((r) => r.top)), B = Math.max(...rects.map((r) => r.bottom));
        blocks.push({ el, L, R, T, B, t: el.textContent.trim().slice(0, 24) });
      }
      // crowded: the nearest block to the right in the same row, letters closer than 8 px
      for (const a of blocks) for (const c of blocks) {
        if (a === c || a.el.contains(c.el) || c.el.contains(a.el)) continue;
        const overlapY = Math.min(a.B, c.B) - Math.max(a.T, c.T);
        if (overlapY < Math.min(a.B - a.T, c.B - c.T) * 0.5) continue;
        const gap = c.L - a.R;
        if (gap >= -2 && gap < 8) out.push({ kind: "crowded", key: `${name(a.el)} | ${name(c.el)}`, text: `"${a.t}" | "${c.t}"`, detail: `${Math.round(gap)} px apart` });
      }
      return out;
    });
    for (const h of hits) {
      const k = `${h.kind}  ${h.key}`;
      const e = found.get(k) || { ...h, where: new Set() };
      e.where.add(`${path}@${w}${dpr !== 1 ? "x" + dpr : ""}`);
      found.set(k, e);
    }
  }
  await ctx.close();
}
await b.close();
const list = [...found.values()];
if (!list.length) { console.log(`PASS  spacing: no squashed lines or crowded text (${PAGES.length} pages, ${RUNS.length} sizes)`); process.exit(0); }
console.log(`FAIL  spacing: ${list.length} squashed / crowded text types`);
for (const e of list) console.log(`  ${e.kind.padEnd(8)} ${e.key}  ${e.text}  (${e.detail})  ${[...e.where].slice(0, 5).join(", ")}${e.where.size > 5 ? ` +${e.where.size - 5}` : ""}`);
process.exit(1);
