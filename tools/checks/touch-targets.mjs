// Touch targets on phones (2026-11-11): every link and button should be tappable over at least
// 44 x 44 CSS px. Measures the REAL hit area: from the centre of each target it walks left/right/up/down with
// document.elementFromPoint until the point no longer lands on that target, so padding and ::before/::after hit
// extensions count, and a neighbour that steals part of the area makes it smaller. Links inside running text
// (inline in a sentence) are exempt, as in WCAG 2.5.5. The mobile menu is opened and checked too.
// Fails on any small target outside the known gap-limited components in tools/checks/touch-known.json, or on a
// known one that got smaller than recorded there (so the U1 gains can't silently regress).
//
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/touch-targets.mjs <base-url> [width=390] [--all]
//        --all lists every target, not only the small ones.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const args = process.argv.slice(2);
const base = args[0];
const W = Number(args.find((a, i) => i > 0 && /^\d+$/.test(a)) || 390);
const ALL = args.includes("--all");
const MIN = 44;
const PAGES = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/guides/next-gen-traffic/install/", "/guides/next-gen-traffic/nve-compatibility/", "/guides/next-gen-traffic/troubleshooting/", "/devlog/", "/devlog/ikigai-is-now-greystrom/", "/tools/", "/privacy/", "/terms/"];

async function measure(p, scopeSel) {
  return p.evaluate(async ({ scopeSel, MIN }) => {
    const scope = document.querySelector(scopeSel) || document;
    const out = [];
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05 && r.width > 0 && r.height > 0; };
    const label = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : ""} "${(el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30)}"`;
    // The menu's links are measured with the menu open (second pass); while it is closed they are not tappable.
    const menuClosed = scopeSel === "body" && document.querySelector("[data-burger]")?.getAttribute("aria-expanded") === "false" && getComputedStyle(document.querySelector("[data-burger]")).display !== "none";
    const targets = [...scope.querySelectorAll("a[href],button,[role=button],summary")].filter(vis).filter((el) => !(menuClosed && el.closest("#nav-menu")));
    const boxes = targets.map((el) => el.getBoundingClientRect());
    for (const [i, el] of targets.entries()) {
      // Inline links in a sentence are exempt (WCAG 2.5.5 "inline" exception).
      const cs = getComputedStyle(el);
      if (cs.display === "inline" && el.closest("p,li,td,dd,dt") && (el.closest("p,li,td,dd,dt").textContent.trim().length > el.textContent.trim().length + 2)) continue;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const r = el.getBoundingClientRect();
      const cx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), cy = r.top + r.height / 2;
      const own = (x, y) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false; const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h)); };
      if (!own(cx, cy)) { out.push({ el: label(el), w: 0, h: 0, note: "centre covered" }); continue; }
      const reach = (dx, dy) => { let n = 0; while (n < 60 && own(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
      const w = reach(-1, 0) + reach(1, 0) + 1, h = reach(0, -1) + reach(0, 1) + 1;
      // Free room to the nearest other target above/below (same column) and left/right (same row), in page px:
      // a hit area can grow into half of it without taking taps from the neighbour.
      const me = boxes[i]; let up = 99, down = 99, left = 99, right = 99;
      boxes.forEach((o, j) => {
        if (j === i || targets[j].contains(el) || el.contains(targets[j])) return;
        const xOverlap = o.left < me.right && o.right > me.left, yOverlap = o.top < me.bottom && o.bottom > me.top;
        if (xOverlap && o.bottom <= me.top) up = Math.min(up, me.top - o.bottom);
        if (xOverlap && o.top >= me.bottom) down = Math.min(down, o.top - me.bottom);
        if (yOverlap && o.right <= me.left) left = Math.min(left, me.left - o.right);
        if (yOverlap && o.left >= me.right) right = Math.min(right, o.left - me.right);
      });
      const room = `room ↑${Math.round(up)} ↓${Math.round(down)} ←${Math.round(left)} →${Math.round(right)}`;
      // The component it belongs to, for the known gap-limited list (tools/checks/touch-known.json).
      const GROUPS = [[".footer__left", "footer columns"], [".mplan__links", "follow list"], [".about__socials", "about follow list"], [".guide__toc", "guide contents"], [".legal__head .crumbs", "guide trail"], [".feat__btn", "featured button"]];
      const group = (GROUPS.find(([s]) => el.closest(s)) || [])[1] || null;
      out.push({ el: label(el), w, h, box: `${Math.round(r.width)}x${Math.round(r.height)}`, room, group });
    }
    return out;
  }, { scopeSel, MIN });
}

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const ctx = await b.newContext({ viewport: { width: W, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
const p = await ctx.newPage();
let small = 0, total = 0, regressed = 0;
const seen = new Map();
// Known gap-limited components (owner decision pending: reaching 44 px there needs more visible spacing). A target
// in one of them may stay under 44 px but not below the recorded size; any other small target fails.
const knownFile = new URL("./touch-known.json", import.meta.url);
const known = (await import("node:fs")).existsSync(knownFile) ? JSON.parse((await import("node:fs")).readFileSync(knownFile, "utf8")).groups : {};
for (const path of PAGES) {
  await p.goto(base + path, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(600);
  const rows = await measure(p, "body");
  // The mobile menu: open it and measure what is inside.
  const burger = await p.$("[data-burger]");
  if (burger && (await burger.isVisible())) {
    await p.evaluate(() => scrollTo(0, 0)); await burger.click(); await p.waitForTimeout(700);
    rows.push(...(await measure(p, "#nav-menu")).map((r) => ({ ...r, el: "menu " + r.el })));
    await burger.click(); await p.waitForTimeout(400);
  }
  for (const r of rows) {
    total++;
    const bad = r.w < MIN || r.h < MIN;
    if (bad) small++;
    const allow = r.group && known[r.group];
    r.regress = bad && (!allow || r.w < Math.min(MIN, allow.w) || r.h < Math.min(MIN, allow.h));
    if (r.regress) regressed++;
    const k = r.el + (r.group ? ` (${r.group})` : "");
    if (bad || ALL) { if (!seen.has(k)) seen.set(k, { ...r, pages: [] }); seen.get(k).pages.push(path); }
  }
}
await b.close();
for (const [k, r] of seen) console.log(`${r.regress ? "NEW  " : r.w < MIN || r.h < MIN ? "known" : "ok   "}  ${String(r.w).padStart(3)}x${String(r.h).padEnd(3)} (box ${r.box || "-"}, ${r.room || "-"})  ${k}${r.note ? "  " + r.note : ""}  [${r.pages.length} page(s): ${r.pages.slice(0, 3).join(" ")}${r.pages.length > 3 ? " ..." : ""}]`);
console.log(`${regressed ? "FAIL" : "PASS"}  touch-targets: ${small} of ${total} targets under ${MIN}x${MIN} px at ${W} px, ${small - regressed} in known gap-limited components, ${regressed} new`);
process.exit(regressed ? 1 : 0);
