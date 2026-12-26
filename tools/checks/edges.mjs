// Edge check (owner, 2026-11-10: "why do I have to discover them all manually?").
// The site clips sideways overflow (overflow-x: clip), so text that runs past the screen edge never causes a sideways
// scroll and the other checks never see it. This loads every page at every phone/tablet width (8 px steps) and at a
// few zoom levels, waits for the intro animations, and lists every visible piece of text, pixel letter or wordmark
// that crosses the left or right edge of the screen.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/edges.mjs [base] [--quick]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "http://127.0.0.1:4700";
const quick = process.argv.includes("--quick");
const pages = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/guides/next-gen-traffic/install/", "/guides/next-gen-traffic/nve-compatibility/", "/guides/next-gen-traffic/troubleshooting/", "/devlog/", "/devlog/ikigai-is-now-greystrom/", "/tools/", "/privacy/", "/terms/"];
const widths = [];
for (let w = 320; w <= 480; w += quick ? 40 : 8) widths.push(w);
widths.push(600, 768, 1024);
const zooms = quick ? [1] : [1, 1.25, 3];
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const found = new Map(); // key -> {worst, where:Set}
let checks = 0;
for (const dpr of zooms) for (const w of widths) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 800 : 900 }, deviceScaleFactor: dpr, ...(w < 768 ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
  const p = await ctx.newPage();
  for (const path of pages) {
    await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(1800);
    const hits = await p.evaluate(() => {
      const vw = document.documentElement.clientWidth, out = [];
      const hidden = (el) => el.closest("[hidden], dialog:not([open]), .nav__menu:not(.is-open), .mega:not(.is-open), .sr-only, [inert]") || (el.closest("[aria-hidden=true]") && !el.closest(".wordmark"));
      const name = (el) => (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : el.tagName.toLowerCase());
      // text with its own characters, plus the drawn wordmark letters
      const els = [...document.querySelectorAll("body *")].filter((el) => [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || el.matches(".wordmark, [data-letter]"));
      for (const el of els) {
        if (hidden(el)) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight * 6) continue;
        // The part you can actually see: the screen, narrowed by every ancestor that clips (overflow hidden/clip).
        // Text that runs past that visible box is cut off, whether the screen edge or a clipping box does the cutting.
        // Scrollable boxes (overflow auto/scroll) are fine: you can scroll to the rest.
        let vl = 0, vr = vw, scrolls = false;
        for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
          const o = getComputedStyle(a);
          if (/(auto|scroll)/.test(o.overflowX)) { scrolls = true; break; }
          if (/(hidden|clip)/.test(o.overflowX)) { const c = a.getBoundingClientRect(); vl = Math.max(vl, c.left); vr = Math.min(vr, c.right); }
        }
        if (scrolls) continue;
        const over = Math.max(r.right - vr, vl - r.left);
        if (over > 0.5) out.push({ key: `${name(el.parentElement || el)} > ${name(el)}`, text: (el.textContent || "").trim().slice(0, 28) || "(wordmark)", over: Math.round(over * 10) / 10 });
      }
      return out;
    });
    checks++;
    for (const h of hits) {
      const e = found.get(h.key) || { worst: 0, text: h.text, where: new Set() };
      e.worst = Math.max(e.worst, h.over); e.where.add(`${path}@${w}${dpr !== 1 ? "x" + dpr : ""}`);
      found.set(h.key, e);
    }
  }
  await ctx.close();
}
await b.close();
const list = [...found.entries()].sort((a, b) => b[1].worst - a[1].worst);
if (!list.length) console.log(`PASS  edges: ${checks} page/width/zoom loads, no text past the screen edge`);
else {
  console.log(`FAIL  edges: ${list.length} element types cross the screen edge (${checks} loads)`);
  for (const [k, e] of list) console.log(`  ${String(e.worst).padStart(6)} px  ${k}  "${e.text}"  ${[...e.where].slice(0, 6).join(", ")}${e.where.size > 6 ? ` +${e.where.size - 6} more` : ""}`);
}
process.exit(list.length ? 1 : 0);
