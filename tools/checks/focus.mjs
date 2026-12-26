// Keyboard focus check (Edge review round 2, 2026-11-11): Tab through every page at 1440 and 390 px and FAIL when
// focus lands on something a sighted keyboard user can't see:
//   lost       focus fell to <body> before the page's last focusable element was reached
//   zero-size  the focused element has no width or height
//   invisible  it (or an ancestor) has visibility hidden / opacity ~0 / content-visibility hidden
//   offscreen  after the browser scrolled it into view it is still outside the window
//   hidden     it sits in a hidden container: aria-hidden, [hidden], inert-less clipped panel (an ancestor's clip-path
//              or overflow clips it away completely), or something else is drawn over its centre
// Each page is tabbed until focus returns to an element already seen or leaves the page.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/focus.mjs <base-url> [--quick] [page ...]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const args = process.argv.slice(2);
const base = args[0];
const QUICK = args.includes("--quick");
const only = args.slice(1).filter((a) => a.startsWith("/"));
const ALL = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/guides/next-gen-traffic/install/", "/guides/next-gen-traffic/nve-compatibility/", "/guides/next-gen-traffic/troubleshooting/", "/devlog/", "/devlog/ikigai-is-now-greystrom/", "/tools/", "/privacy/", "/terms/", "/does-not-exist/"];
const PAGES = only.length ? only : QUICK ? ["/", "/mods/next-gen-traffic/", "/guides/next-gen-traffic/install/", "/does-not-exist/"] : ALL;
const WIDTHS = [1440, 390];

const inspect = () => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { lost: true };
  const label = `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : ""} "${(el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32)}"`;
  const r = el.getBoundingClientRect();
  const problems = [];
  if (r.width < 1 || r.height < 1) problems.push("zero-size");
  if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) problems.push("invisible");
  let op = 1;
  for (let e = el; e; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity) || 0;
  if (op < 0.05 && !problems.includes("invisible")) problems.push("invisible");
  if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) problems.push("offscreen");
  if (el.closest("[aria-hidden='true'], [hidden]")) problems.push("hidden (aria-hidden/hidden container)");
  // Clipped away by an ancestor: overflow clipping or clip-path that leaves nothing of the element.
  for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
    const s = getComputedStyle(e);
    const a = e.getBoundingClientRect();
    const clips = s.overflow !== "visible" || s.clipPath !== "none";
    if (!clips) continue;
    let box = a;
    if (s.clipPath.startsWith("inset(")) {
      // inset(top right bottom left), each in px or %, CSS shorthand rules for missing values; "round ..." ignored.
      const v = s.clipPath.slice(6, -1).split(" round ")[0].trim().split(/\s+/);
      const [t, rr = t, bb = t, l = rr] = v;
      const px = (x, size) => (x.endsWith("%") ? (parseFloat(x) / 100) * size : parseFloat(x) || 0);
      box = { left: a.left + px(l, a.width), right: a.right - px(rr, a.width), top: a.top + px(t, a.height), bottom: a.bottom - px(bb, a.height) };
    }
    if (s.overflow === "visible" && s.clipPath === "none") continue;
    const visW = Math.min(r.right, box.right) - Math.max(r.left, box.left), visH = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
    if (visW < 1 || visH < 1) { problems.push(`hidden (clipped by ${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]})`); break; }
  }
  // Drawn over: the topmost thing at the centre must be the element, inside it, or something inside a label it owns.
  if (!problems.length) {
    const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
    const hit = document.elementFromPoint(cx, cy);
    if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) problems.push(`hidden (covered by ${hit.tagName.toLowerCase()}.${String(hit.className).split(" ")[0]})`);
  }
  return { label, problems, key: el };
};

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const fails = [];
let steps = 0;
for (const w of WIDTHS) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 844 : 900 }, reducedMotion: "reduce", ...(w < 768 ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
  const p = await ctx.newPage();
  for (const path of PAGES) {
    await p.goto(base + path, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(700);
    // The page fades in (.site) around 700 ms after load: wait for the end of it, at most 5 s. A page that stays hidden still fails.
    await p.waitForFunction(() => { const e = document.querySelector(".site"); return !e || getComputedStyle(e).opacity === "1"; }, null, { timeout: 5000 }).catch(() => {});
    const total = await p.evaluate(() => document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])").length);
    await p.evaluate(() => { window.__seen = new Set(); });
    for (let i = 0; i < total + 3; i++) {
      await p.keyboard.press("Tab");
      await p.waitForTimeout(60);
      steps++;
      const res = await p.evaluate(`(${inspect.toString()})()`);
      if (res.lost) {
        // Leaving the page after the last focusable element is the normal end of a lap.
        const done = await p.evaluate(() => window.__seen.size);
        if (done < 1) fails.push(`${path} @${w}: focus never entered the page`);
        break;
      }
      const again = await p.evaluate(() => { const el = document.activeElement; if (window.__seen.has(el)) return true; window.__seen.add(el); return false; });
      if (again) break;
      if (res.problems.length) fails.push(`${path} @${w}: step ${i + 1} ${res.label}: ${res.problems.join(", ")}`);
    }
  }
  await ctx.close();
}
await b.close();
console.log(`${fails.length ? "FAIL" : "PASS"}  focus: ${PAGES.length} pages x ${WIDTHS.length} widths, ${steps} Tab presses, ${fails.length} problems`);
fails.slice(0, 60).forEach((f) => console.log("  " + f));
process.exit(fails.length ? 1 : 0);
