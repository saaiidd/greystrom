// Layout QA (owner request 2026-11-09: "build a tool that checks every single stuff so it's perfect").
// One run finds the layout defects people otherwise spot by eye:
//   A  header sweep: every 16 px from 320 to 1920 at the top of key pages — header parts must not overlap,
//      every visible nav item must be the topmost thing at its own centre (not covered), nothing past the edges.
//   B  every page × 6 viewports × every scroll position:
//      B1 covered text  — the topmost element at the centre of each visible text line must be that text's element
//                         (or inside/around it); catches buttons, images and panels sitting on text.
//      B2 overlapping text — text line boxes and pixel-wordmark letters may not intersect each other.
//      B3 clipped text  — text cut off by an overflow:hidden/clip box (animation masks excluded).
//      B4 image fill    — an <img> with object-fit must fill the box it sits in.
//      B5 tap targets   — on phone widths, links/buttons at least 24×24 px (WCAG 2.2 AA), unless inline in text.
//      B6 sideways scroll — the page is never wider than the viewport.
//      B9 contrast — WCAG AA against the solid colours behind the text (photos/background images skipped).
//      B8 floating header — scrolled: logo/links/Join over content with no nav bar behind them.
//      B7 doubled graphics — the same SVG or image drawn twice on top of itself (two copies of the logo 4 px apart,
//                         owner 2026-11-10). Runs in the header sweep too.
// Invisible things (cumulative opacity < .05, hidden, display none) are skipped; fixed UI (nav, cursor, progress)
// is checked at the top of the page only, since content scrolls under it by design.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/qa.mjs [base] [outJson]
//        env PARTS=A,B  PAGES=/,/about/  VIEWPORTS=1440x900,390x844  SWEEP=320:1920:16
import { createRequire } from "node:module";
import fs from "node:fs";
import { probe } from "./probe.mjs";
const { chromium } = createRequire(import.meta.url)("playwright-core");

const base = process.argv[2] || "http://127.0.0.1:4600";
const outFile = process.argv[3] || ".audit/qa.json";
const PARTS = (process.env.PARTS || "A,B").split(",");
// Every failing page/width gets a screenshot at the spot where the problem was found (for the doctor report).
const SHOTS = process.env.SHOTS_DIR || ".audit/qa-shots";
fs.mkdirSync(SHOTS, { recursive: true });
const shotName = (...parts) => `${SHOTS}/${parts.join("-").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}.png`;
const VIEWPORTS = (process.env.VIEWPORTS || "1440x900,1024x768,768x1024,390x844,1040x552,1280x640").split(",").map((v) => v.split("x").map(Number));
const PAGES = (process.env.PAGES || "/,/mods/next-gen-traffic/,/devlog/,/devlog/ikigai-is-now-greystrom/,/guides/,/guides/next-gen-traffic/install/,/guides/next-gen-traffic/nve-compatibility/,/guides/next-gen-traffic/troubleshooting/,/tools/,/about/,/privacy/,/terms/,/missing-page/").split(",");
const [S0, S1, SS] = (process.env.SWEEP || "320:1920:16").split(":").map(Number);
const SWEEP_PAGES = (process.env.SWEEP_PAGES || "/,/about/,/mods/next-gen-traffic/").split(",");

// ---------------- runner ----------------
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const report = { sweep: [], pages: [] };
const newPage = async (w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); localStorage.setItem("consent", "declined"); } catch {} });
  return { ctx, page };
};
const ready = async (page) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1400); };

if (PARTS.includes("A")) {
  for (const p of SWEEP_PAGES) {
    const { ctx, page } = await newPage(1440, 900);
    await page.goto(base + p, { waitUntil: "load" });
    await ready(page);
    for (let w = S0; w <= S1; w += SS) {
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await page.waitForTimeout(w === S0 ? 1200 : 450);
      const r = await page.evaluate(probe, { includeFixed: true, header: true, phone: w < 768 });
      const issues = [...r.header, ...r.overlap.map((x) => "overlap: " + x), ...r.covered.map((x) => "covered: " + x), ...r.doubled.map((x) => "doubled: " + x), ...(r.sideways ? ["sideways: " + r.sideways] : [])];
      if (issues.length) {
        const row = { page: p, width: w, issues };
        if (!report.sweep.some((s) => s.page === p && s.shot)) { row.shot = shotName("sweep", p, w); await page.screenshot({ path: row.shot }); }
        report.sweep.push(row);
      }
    }
    await ctx.close();
  }
  const widths = [...new Set(report.sweep.map((s) => s.width))];
  console.log(`${report.sweep.length ? "FAIL" : "PASS"}  A header sweep ${S0}-${S1}/${SS}px on ${SWEEP_PAGES.length} pages: ${report.sweep.length} failing (page,width) combos${widths.length ? " at widths " + widths.join(",") : ""}`);
  report.sweep.slice(0, 8).forEach((s) => console.log(`   ${s.page} @${s.width}: ${s.issues.slice(0, 3).join(" | ")}`));
}

if (PARTS.includes("B")) {
  const totals = { covered: 0, overlap: 0, clipped: 0, imgfill: 0, tap: 0, doubled: 0, floating: 0, contrast: 0, sideways: 0 };
  for (const [w, h] of VIEWPORTS) {
    for (const p of PAGES) {
      const { ctx, page } = await newPage(w, h);
      await page.goto(base + p, { waitUntil: "load" });
      await ready(page);
      let firstBadY = null;
      const found = { covered: new Set(), overlap: new Set(), clipped: new Set(), imgfill: new Set(), tap: new Set(), doubled: new Set(), floating: new Set(), contrast: new Set(), sideways: new Set() };
      const take = (r, at, y) => {
        if (firstBadY === null && ["covered", "overlap", "clipped", "imgfill", "doubled", "floating", "contrast"].some((k) => r[k].length) || (firstBadY === null && r.sideways)) firstBadY = y;
        for (const k of ["covered", "overlap", "clipped", "imgfill", "tap", "doubled", "floating", "contrast"]) r[k].forEach((x) => found[k].add(x + (k === "tap" || k === "imgfill" ? "" : ` @${at}`)));
        if (r.sideways) found.sideways.add(r.sideways);
      };
      take(await page.evaluate(probe, { includeFixed: true, header: false, phone: w < 768 }), "top", 0);
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = Math.round(h * 0.6); y < total; y += Math.round(h * 0.6)) {
        await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
        await page.waitForTimeout(650);
        let r = await page.evaluate(probe, { includeFixed: false, header: false, phone: w < 768, floating: true });
        if (r.covered.length || r.clipped.length || r.overlap.length) {
          // Re-measure once: keep only what is still there after animations settle.
          await page.waitForTimeout(1200);
          const again = await page.evaluate(probe, { includeFixed: false, header: false, phone: w < 768, floating: true });
          for (const k of ["covered", "clipped", "overlap"]) r[k] = r[k].filter((x) => again[k].includes(x));
        }
        take(r, `y${y}`, y);
      }
      const row = { viewport: `${w}x${h}`, page: p };
      if (firstBadY !== null) {
        await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), firstBadY);
        await page.waitForTimeout(500);
        row.shot = shotName("page", p, `${w}x${h}`, `y${firstBadY}`);
        await page.screenshot({ path: row.shot });
      }
      let n = 0;
      for (const k of Object.keys(found)) { row[k] = [...found[k]]; n += row[k].length; totals[k] += row[k].length; }
      report.pages.push(row);
      if (n) console.log(`ISSUES ${w}x${h} ${p}: ` + Object.keys(found).filter((k) => found[k].size).map((k) => `${k} ${found[k].size}`).join(", ") + "\n   " + Object.keys(found).flatMap((k) => [...found[k]].slice(0, 2).map((x) => `${k}: ${x}`)).join("\n   "));
      await ctx.close();
    }
  }
  const sum = Object.values(totals).reduce((a, b) => a + b, 0);
  console.log(`${sum ? "FAIL" : "PASS"}  B pages: ${PAGES.length} pages × ${VIEWPORTS.length} viewports — ` + Object.entries(totals).map(([k, v]) => `${k} ${v}`).join(", "));
}

await browser.close();
fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
console.log("->", outFile);
