// Acceptance check 7 (404 "Lester screen"): the sequence matches the MP4 reference frame for frame,
// with the 404 text; it ends on "404 · PAGE NOT FOUND" and stays there; HTTP 404 + noindex;
// reduced motion shows the final state; no-JS shows the final text; no horizontal scroll at 375 px.
//
// usage: node tools/checks/lester-frames.mjs [distDir] [port]
//   needs a built site (npx astro build), playwright-core in .audit/.node
//   (npm i --prefix .audit/.node playwright-core), Chrome, and Python with Pillow + numpy for the sheets
//   (env LESTER_PY overrides the Python path; env CHROME overrides the Chrome path).
// Output: .audit/lester/ — ours/kNN.png (our stage at frame k = k/22 s), sheet-*.png (reference | ours),
//   final-5s.png, reduced-motion.png, nojs.png, mobile-375.png, realtime-5s.png, metrics.json.
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DIST = path.resolve(process.argv[2] || path.join(ROOT, "dist"));
const PORT = Number(process.argv[3] || 4611);
const OUT = path.join(ROOT, ".audit", "lester");
const REF = `${os.homedir()}/Desktop/GREYSTROM_BRAND/website_refs/404_lester/frames_mp4`;
const PY = process.env.LESTER_PY || `${os.homedir()}/AppData/Local/Programs/Python/Python312/python.exe`;
const CHROME = process.env.CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const FPS = 22, FRAMES = 49;
const FOUND = "404 · PAGE NOT FOUND";
const SEARCHING = "SEARCHING";
// Reference frame table (measured from frames_mp4, see .superpowers/sdd/task-11-report.md)
const DOTS = [0, 0, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2];
const FILL = [0, 0, 0, 0, 0.0795, 0.0795, 0.0795, 0.0795, 0.2461, 0.2461, 0.7578, 0.7578, 0.7578, 0.7578, 0.7578, 0.7578, 0.7578, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

const require = createRequire(path.join(ROOT, ".audit", ".node", "package.json"));
const { chromium } = require("playwright-core");

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`); };

fs.mkdirSync(path.join(OUT, "ours"), { recursive: true });
if (!fs.existsSync(path.join(DIST, "404.html"))) { console.error(`no ${DIST}\\404.html: build first`); process.exit(2); }

const server = spawn(PY, ["-I", path.join(ROOT, "tools", "serve.py"), String(PORT), DIST], { stdio: "ignore" });
const base = `http://127.0.0.1:${PORT}`;
let browser;
try {
  for (let i = 0; ; i++) {
    try { await (await fetch(base + "/")).arrayBuffer(); break; } catch { if (i > 50) throw new Error("server did not start"); await new Promise((r) => setTimeout(r, 100)); }
  }

  // ---- HTTP + static HTML (what a no-JS client and a crawler get)
  const res = await fetch(base + "/this-page-does-not-exist");
  const html = await res.text();
  ok(res.status === 404, `unknown path returns HTTP 404 (got ${res.status})`);
  ok(/<meta name="robots" content="noindex"/.test(html), "404 page emits <meta name=\"robots\" content=\"noindex\">");
  ok(html.includes(FOUND), "final label text is in the HTML at build time");
  ok(/<a[^>]+href="\/"[^>]*>[^<]*Back to home/.test(html) && /<a[^>]+href="\/mods"[^>]*>[^<]*See the mods/.test(html), "both links are in the HTML (href / and /mods)");
  ok(!/global[^"]*\.css/.test(html), "the 404 does not load the global stylesheet");

  browser = await chromium.launch({ executablePath: CHROME, args: ["--force-color-profile=srgb", "--font-render-hinting=none"] });

  // ---- frame-by-frame capture at the reference's 22 fps timestamps, at the reference's own size (640x576)
  const ctx = await browser.newContext({ viewport: { width: 640, height: 576 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(base + "/nowhere?seek=0");
  await page.waitForFunction(() => window.__lesterReady === true, null, { timeout: 15000 });
  const stage = await page.$eval("[data-lester-stage]", (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  ok(Math.abs(stage.width - 640) < 0.5 && Math.abs(stage.height - 576) < 0.5 && Math.abs(stage.x) < 0.5 && Math.abs(stage.y) < 0.5, `at a 640x576 viewport the stage is the whole viewport, like the reference frame (got ${stage.width}x${stage.height} at ${stage.x},${stage.y})`);
  const clip = { x: Math.round(stage.x), y: Math.round(stage.y), width: 640, height: 576 };
  const states = [];
  for (let k = 0; k < FRAMES; k++) {
    const st = await page.evaluate((t) => window.__lesterSeek(t), k / FPS);
    states.push(st);
    await page.screenshot({ path: path.join(OUT, "ours", `k${String(k).padStart(2, "0")}.png`), clip });
  }
  let seqOk = true;
  for (let k = 0; k < 27; k++) {
    const want = SEARCHING + ".".repeat(DOTS[k]);
    if (states[k].label !== want || Math.abs(states[k].fill - FILL[k]) > 0.002 || states[k].frame !== k) { seqOk = false; console.log(`   k=${k}: got`, states[k], "want", want, FILL[k]); }
  }
  ok(seqOk, "k=0..26: label SEARCHING + reference dots, bar fill = reference fraction, frame index = k");
  ok(states[27].phase === "flash" && states[28].phase === "green", "k=27 is the violet flash, k=28 the green noise");
  ok(states.slice(29).every((s) => s.label === FOUND), "k=29..48: label is 404 · PAGE NOT FOUND");
  ok(states[41].rects === 1 && states[46].rects === 2 && states[40].rects === 0, "rectangles appear at k=41 and k=46");

  // ---- final state at t = 5 s (and it stays)
  const fin = await page.evaluate(() => window.__lesterSeek(5));
  await page.screenshot({ path: path.join(OUT, "final-5s.png") });
  const fin2 = await page.evaluate(() => window.__lesterSeek(60));
  ok(fin.label === FOUND && fin2.label === FOUND && fin.phase === "final", `t=5 s and t=60 s: final state, label "${FOUND}"`);
  const links = await page.$$eval("[data-lester-links] a", (as) => as.map((a) => { const r = a.getBoundingClientRect(); return { href: a.getAttribute("href"), vis: getComputedStyle(a).visibility, r: [r.left, r.top, r.right, r.bottom] }; }));
  const boxR = await page.$eval("[data-lester-box]", (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
  ok(links.length === 2 && links[0].href === "/" && links[1].href === "/mods" && links.every((l) => l.vis === "visible" && l.r[0] >= 0 && l.r[2] <= 640 && l.r[1] >= boxR[3] && l.r[3] <= 576), "final state at 640x576: both links (/ and /mods) on screen, below the box");
  await ctx.close();

  // ---- real clock: no seek flag, the sequence plays and ends on the 404 label
  const rt = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const rp = await rt.newPage();
  await rp.goto(base + "/nowhere");
  await rp.waitForTimeout(800);
  const mid = await rp.$eval("[data-lester-label]", (el) => el.textContent);
  await rp.waitForTimeout(4200);
  const end = await rp.$eval("[data-lester-label]", (el) => el.textContent);
  await rp.screenshot({ path: path.join(OUT, "realtime-5s.png") });
  ok(mid.startsWith(SEARCHING) && end === FOUND, `real clock: "${mid}" at ~0.8 s, "${end}" at ~5 s`);
  await rt.close();

  // ---- reduced motion: final state, nothing moves
  const rm = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  const rmp = await rm.newPage();
  await rmp.goto(base + "/nowhere");
  await rmp.waitForTimeout(400);
  const a1 = await rmp.screenshot({ path: path.join(OUT, "reduced-motion.png") });
  await rmp.waitForTimeout(900);
  const a2 = await rmp.screenshot();
  const rmLabel = await rmp.$eval("[data-lester-label]", (el) => el.textContent);
  ok(rmLabel === FOUND, "reduced motion: label is 404 · PAGE NOT FOUND immediately");
  ok(Buffer.compare(a1, a2) === 0, "reduced motion: two screenshots 0.9 s apart are identical (no animation)");
  await rm.close();

  // ---- JavaScript disabled
  const nj = await browser.newContext({ viewport: { width: 1280, height: 720 }, javaScriptEnabled: false });
  const njp = await nj.newPage();
  await njp.goto(base + "/nowhere");
  await njp.waitForTimeout(300);
  await njp.screenshot({ path: path.join(OUT, "nojs.png") });
  const njLabel = await njp.$eval("[data-lester-label]", (el) => el.innerText);
  const njLinks = await njp.$$eval("[data-lester-links] a", (as) => as.filter((a) => a.offsetWidth > 0 && getComputedStyle(a).visibility === "visible").length);
  ok(njLabel === FOUND && njLinks === 2, "no JS: label and both links visible");
  await nj.close();

  // ---- mobile 375 px
  const mb = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mbp = await mb.newPage();
  await mbp.goto(base + "/nowhere");
  await mbp.waitForTimeout(3000);
  const sw = await mbp.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
  await mbp.screenshot({ path: path.join(OUT, "mobile-375.png") });
  const mLinks = await mbp.$$eval("[data-lester-links] a", (as) => as.map((a) => a.getBoundingClientRect()).every((r) => r.left >= 0 && r.right <= 375 && r.bottom <= 812));
  ok(sw <= 375, `mobile 375 px: no horizontal scroll (scrollWidth ${sw})`);
  ok(mLinks, "mobile 375 px: both links on screen");
  await mb.close();
} finally {
  if (browser) await browser.close();
  server.kill();
}

// ---- side-by-side sheets + per-frame metrics (Pillow)
const py = spawnSync(PY, [path.join(ROOT, "tools", "lester", "sheet.py"), REF, path.join(OUT, "ours"), OUT], { encoding: "utf8" });
process.stdout.write(py.stdout || "");
if (py.status !== 0) { process.stderr.write(py.stderr || ""); fails.push("sheet.py failed"); }
else {
  const m = JSON.parse(fs.readFileSync(path.join(OUT, "metrics.json"), "utf8"));
  const bad = m.frames.filter((f) => f.meanDist > m.limits.meanDist);
  ok(bad.length === 0, `every frame's mean colour is within ${m.limits.meanDist} of the reference (worst k=${m.worst.k}: ${m.worst.meanDist})` + (bad.length ? ` — off: ${bad.map((f) => f.k).join(",")}` : ""));
  const badS = m.frames.filter((f) => f.k < 27 && f.lumCorr < m.limits.lumCorr);
  ok(badS.length === 0, `k=0..26: downscaled luminance correlation with the reference >= ${m.limits.lumCorr} (min ${m.minCorr})` + (badS.length ? ` — off: ${badS.map((f) => f.k).join(",")}` : ""));
  // Full resolution, 640x576, no downscaling:
  const run = m.frames.filter((f) => f.k < 27);
  const badF = run.filter((f) => f.faceCellCorr < m.limits.faceCellCorr || f.faceCellMAE > m.limits.faceCellMAE);
  ok(badF.length === 0, `k=0..26 face, per character cell at full res: glyph-brightness correlation >= ${m.limits.faceCellCorr} (min ${m.summary.faceCellCorrMin}) and mean abs error <= ${m.limits.faceCellMAE} levels (max ${m.summary.faceCellMAEMax})` + (badF.length ? ` — off: ${badF.map((f) => f.k).join(",")}` : ""));
  const badB = run.filter((f) => f.boxEdgeErr > m.limits.boxEdgeErr);
  ok(badB.length === 0, `k=0..26 box rect at full res: every outline edge within ${m.limits.boxEdgeErr} px of the reference's (max ${m.summary.boxEdgeErrMax} px; ref ${JSON.stringify(m.summary.refBox)}, ours ${JSON.stringify(m.summary.oursBox)})`);
  const badBar = run.filter((f) => f.barEdgeErr > m.limits.barEdgeErr);
  ok(badBar.length === 0, `k=0..26 bar fill right edge within ${m.limits.barEdgeErr} px of the reference's at full res (max ${m.summary.barEdgeErrMax} px)`);
  const badP = run.filter((f) => f.boxPixMAE > m.limits.boxPixMAE);
  const st = m.structure, sl = m.limits;
  const badSt = st.filter((x) => x.ssim < sl.ssim || x.edgeCorr < sl.edgeCorr || x.cellRMS > sl.cellRMS);
  ok(badSt.length === 0, `STRUCTURE (face box, frames ${st.map((x) => x.k).join(",")}): SSIM >= ${sl.ssim} (min ${m.summary.structure.ssimMin}), Sobel edge correlation >= ${sl.edgeCorr} (min ${m.summary.structure.edgeCorrMin}), per-cell RMS <= ${sl.cellRMS} (max ${m.summary.structure.cellRMSMax})` + (m.summary.baseline0f9c793 ? ` [0f9c793 baseline: SSIM ${m.summary.baseline0f9c793.ssimMin}, edge ${m.summary.baseline0f9c793.edgeCorrMin}, RMS ${m.summary.baseline0f9c793.cellRMSMax}]` : "") + (badSt.length ? ` — off: ${badSt.map((x) => x.k).join(",")}` : ""));
  ok(badP.length === 0, `k=0..26 box region pixel mean abs error (ours blurred 0.8 px like the H.264 reference) <= ${m.limits.boxPixMAE} (max ${m.summary.boxPixMAEMax}, unblurred ${m.summary.boxPixMAERawMax}; label band excluded since its text differs by design, label band max ${m.summary.labelBandMAEMax})`);
}

console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASS");
process.exit(fails.length ? 1 : 0);
