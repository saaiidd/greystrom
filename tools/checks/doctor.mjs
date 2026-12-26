// Site doctor (owner 2026-11-10: "an automation tool that goes to the website ... designed to only catch issues,
// so I don't have to go and look manually myself").
//
// One command builds the site, freezes a copy, serves it, runs every checker against it and writes ONE report page
// that lists only the problems, each with its page, screen size and a screenshot. Green = nothing to look at.
//
//   npm run doctor            the full set (about 30 min: every page x every width x every interaction)
//   npm run doctor -- --quick header sweep + states on 3 key pages, no Lighthouse (about 5 min)
//   flags: --no-build (use the current dist), --dist <folder> (check another built folder), --open (open the report)
//
// Checkers it runs (each one is mutation-tested: it fails on a planted or historical defect):
//   colours      tools/checks/hue-scan.mjs   no hue outside the 404 (steel palette)
//   seo          tools/checks/seo.mjs        unique titles/descriptions, JSON-LD required fields, no hard-coded domain
//   font         greystrom-pixel/check_logo_match.py  the font's G R E Y S T O M match the logo pixel for pixel
//   acceptance   tools/checks/acceptance.mjs spec 12 checks 3, 4, 7, 8, 9 (fonts, JS off, 404, reduced motion, 375 px)
//   header sweep tools/checks/qa.mjs A       every 8 px from 320 to 1920: header parts overlap / covered / off-screen / drawn twice
//   pages        tools/checks/qa.mjs B       every page x 6 sizes x every scroll position: covered, overlapping or cut-off text,
//                                            images not filling, tap targets, sideways scroll, logos drawn twice, floating nav
//   interactions tools/checks/states.mjs     menus, resizes, touch <-> mouse, hide/peek, chips, Back, dialogs: leftovers, jumps,
//                                            page end, nav without its logo, plus all of the above after every step
//   speed        Lighthouse mobile           Home + Next Gen Traffic: performance >= 85, accessibility >= 95, SEO = 100
// What no script can judge: whether something looks good. The report ends with a contact sheet of every page at the four
// QA widths for a quick visual pass.
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const QUICK = args.includes("--quick"), OPEN = args.includes("--open");
// --dist <folder>: check an already-built folder instead of building (also how the report itself is tested on a broken build)
const DIST_ARG = args.includes("--dist") ? args[args.indexOf("--dist") + 1] : null;
const BUILD = !args.includes("--no-build") && !DIST_ARG;
const PY = `${os.homedir()}/AppData/Local/Programs/Python/Python312/python.exe`;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
// Astro 7 needs Node >= 22.23; the PC's own Node is older, so children run on the portable Node 24 when it exists.
const NODE24 = `${os.homedir()}/Tools/node24/node.exe`;
const NODE = fs.existsSync(NODE24) ? NODE24 : process.execPath;
const PORT = 4700, BASE = `http://127.0.0.1:${PORT}`;
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const RUN = path.resolve(`.audit/doctor/${stamp}`);
fs.mkdirSync(RUN, { recursive: true });
const env = { ...process.env, NODE_PATH: path.resolve(".audit/.node/node_modules"), CHROME_PATH: CHROME, SHOTS_DIR: path.join(RUN, "shots") };
const log = (s) => { process.stdout.write(s + "\n"); fs.appendFileSync(path.join(RUN, "doctor.log"), s + "\n"); };

function run(name, cmd, cmdArgs, extraEnv = {}) {
  const t0 = Date.now();
  log(`-- ${name} ...`);
  const r = spawnSync(cmd, cmdArgs, { env: { ...env, ...extraEnv }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || "") + (r.stderr || "");
  fs.writeFileSync(path.join(RUN, `${name.replace(/\W+/g, "-")}.txt`), out);
  log(`   ${out.split("\n").filter((l) => /^(PASS|FAIL)/.test(l)).join("\n   ") || "(no PASS/FAIL line, exit " + r.status + ")"}  [${Math.round((Date.now() - t0) / 1000)} s]`);
  return { out, status: r.status };
}
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };

// 1. build + freeze
if (BUILD) { const b = run("build", NODE, ["node_modules/astro/bin/astro.mjs", "build"], {}); if (!/Complete!/.test(b.out)) { log("BUILD FAILED, see build.txt"); process.exit(2); } }
const DIST = path.join(RUN, "dist");
fs.cpSync(DIST_ARG || "dist", DIST, { recursive: true });
log(`frozen build: ${DIST}`);

// 2. serve the frozen copy
const server = spawn(PY, ["-I", "tools/serve.py", String(PORT), DIST], { stdio: "ignore" });
const up = async () => { for (let i = 0; i < 40; i++) { try { const r = await fetch(BASE + "/"); if (r.ok) return true; } catch {} await new Promise((r) => setTimeout(r, 250)); } return false; };
if (!(await up())) { log("server did not start"); server.kill(); process.exit(2); }

const checks = [];
const add = (c) => { checks.push(c); log(`   => ${c.ok ? "PASS" : "FAIL"}  ${c.name}: ${c.summary}`); };
try {
  // 3. static checks
  let r = run("colours", NODE, ["tools/checks/hue-scan.mjs", DIST]);
  add({ name: "Colours (no hue outside 404)", ok: /PASS/.test(r.out) && r.status === 0, summary: (r.out.match(/HUE SCAN[^\n]*/) || [""])[0], issues: r.status ? r.out.split("\n").filter((l) => /#|rgb|hsl/.test(l)).slice(0, 40) : [] });
  // Repeated headings (owner, 2026-11-11): a small label and the heading under it must not say the same thing.
  r = run("headings", NODE, ["tools/checks/headings.mjs", DIST]);
  add({ name: "No repeated label/heading pairs", ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+headings[^\n]*/) || ["did not run"])[0],
    issues: r.out.split("\n").filter((l) => l.startsWith("SAME")) });
  r = run("seo", NODE, ["tools/checks/seo.mjs", DIST]);
  const seo = readJson(".audit/seo.json");
  add({ name: "SEO (titles, descriptions, JSON-LD, no hard-coded domain)", ok: /^PASS/m.test(r.out), summary: (r.out.match(/(PASS|FAIL)[^\n]*/) || [""])[0], issues: seo?.problems || [] });
  // Security headers (H1, 2026-11-11): public/_headers has the agreed headers, the CSP is still Report-Only, and every
  // inline script's hash is in script-src.
  r = run("headers", NODE, ["tools/checks/headers.mjs", DIST]);
  add({ name: "Security headers (_headers, CSP hashes)", ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+headers[^\n]*/) || ["did not run"])[0],
    issues: r.out.split("\n").filter((l) => /^\s{2}\S/.test(l)).map((l) => l.trim()) });
  r = run("font", PY, ["-I", "tools/greystrom-pixel/check_logo_match.py"]);
  add({ name: "Pixel font matches the logo", ok: /LOGO MATCH OK/.test(r.out), summary: r.out.trim().split("\n").pop(), issues: /LOGO MATCH OK/.test(r.out) ? [] : r.out.trim().split("\n").slice(-20) });

  // 4. browser checks. First the probe's self-test: if the checker itself is broken, say so instead of a false green.
  r = run("probe-selftest", NODE, ["tools/checks/probe-selftest.mjs", BASE]);
  const stLines = r.out.split("\n").filter((l) => /^(PASS|FAIL)/.test(l));
  add({ name: "Checker self-test (planted defects are caught)", ok: r.status === 0 && stLines.length > 0, summary: `${stLines.filter((l) => l.startsWith("PASS")).length}/${stLines.length} planted cases behave`, issues: stLines.filter((l) => l.startsWith("FAIL")) });
  // 4. browser checks
  // Quick mode skips the slow page-by-page checks 4 and 9 (about 12 min); the full run keeps all five.
  r = run("acceptance", NODE, ["tools/checks/acceptance.mjs", BASE, path.join(RUN, "acceptance.json")], QUICK ? { CHECKS: "3,7,8" } : {});
  const accLines = r.out.split("\n").filter((l) => /^(PASS|FAIL)/.test(l));
  add({ name: QUICK ? "Spec checks 3, 7, 8 (quick)" : "Spec checks 3, 4, 7, 8, 9", ok: accLines.length > 0 && !accLines.some((l) => l.startsWith("FAIL")), summary: `${accLines.filter((l) => l.startsWith("PASS")).length}/${accLines.length} pass`, issues: accLines.filter((l) => l.startsWith("FAIL")) });

  r = run("header-sweep", NODE, ["tools/checks/qa.mjs", BASE, path.join(RUN, "qa-sweep.json")], { PARTS: "A", SWEEP: QUICK ? "320:1920:32" : "320:1920:8" });
  const sweep = readJson(path.join(RUN, "qa-sweep.json"))?.sweep || [];
  add({ name: `Header at every width (320-1920 every ${QUICK ? 32 : 8} px)`, ok: !sweep.length, summary: sweep.length ? `${sweep.length} failing widths` : "0 failing widths",
    issues: sweep.map((s) => ({ where: `${s.page} at ${s.width} px`, list: s.issues, shot: s.shot })) });

  // Text past the screen edge (owner, 2026-11-10). Overflow is clipped site-wide, so nothing else catches it.
  // Full: every 8 px from 320 to 480 + 600/768/1024, at 100%, 125% and 300% zoom, all pages. Quick: 40 px steps, 100%.
  r = run("edges", NODE, ["tools/checks/edges.mjs", BASE, ...(QUICK ? ["--quick"] : [])]);
  const edgeLines = r.out.split("\n").filter((l) => /^\s+[\d.]+ px/.test(l)).map((l) => l.trim());
  add({ name: `No text past the screen edge (${QUICK ? "5 widths, 100%" : "every 8 px, 3 zoom levels"})`, ok: r.status === 0 && /^PASS/m.test(r.out), summary: (r.out.match(/(PASS|FAIL)\s+edges[^\n]*/) || ["did not run"])[0], issues: edgeLines });

  // Squashed text (owner, 2026-11-11): wrapped lines with no spacing, side-by-side text closer than 8 px.
  r = run("spacing", NODE, ["tools/checks/spacing.mjs", BASE, ...(QUICK ? ["--quick"] : [])]);
  add({ name: `No squashed or crowded text (${QUICK ? "390, 1440 px" : "5 sizes incl. 125% zoom"})`, ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+spacing[^\n]*/) || ["did not run"])[0],
    issues: r.out.split("\n").filter((l) => /^\s+(lines|crowded)/.test(l)).map((l) => l.trim()) });

  // Touch targets (U1, 2026-11-11): real hit areas at 390 px (elementFromPoint), 44 x 44 px wanted; only the known
  // gap-limited components in tools/checks/touch-known.json may stay smaller, never below their recorded size.
  r = run("touch-targets", NODE, ["tools/checks/touch-targets.mjs", BASE, "390"]);
  add({ name: "Touch targets 44 x 44 px on phones (known gap-limited excepted)", ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+touch-targets[^\n]*/) || ["did not run"])[0],
    issues: r.out.split("\n").filter((l) => l.startsWith("NEW")).map((l) => l.trim()) });

  // Keyboard focus (Edge review round 2, 2026-11-11): Tab through the pages at 1440 and 390 px; fails when focus lands
  // on something invisible, zero-size, off-screen, covered or inside a hidden/clipped container (e.g. a closed menu).
  r = run("focus", NODE, ["tools/checks/focus.mjs", BASE, ...(QUICK ? ["--quick"] : [])]);
  add({ name: `Keyboard focus always visible (${QUICK ? "4 pages" : "all pages"}, 1440 + 390 px)`, ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+focus[^\n]*/) || ["did not run"])[0],
    issues: r.out.split("\n").filter((l) => /^\s{2}\//.test(l)).map((l) => l.trim()) });

  // Image file sizes (2026-11-12, Lighthouse: a 1280 px file in a 250 px menu card): every responsive image must fetch
  // the smallest listed file that covers its drawn width x device pixels. Fails on oversized; cover-cropped images that
  // could be sharper are listed as warnings (owner decision), not failures.
  r = run("img-sizes", NODE, ["tools/checks/img-sizes.mjs", BASE, ...(QUICK ? ["--quick"] : [])]);
  add({ name: `Images fetch the right file size (${QUICK ? "3 pages, 1440 + 390@2x" : "11 pages, 6 sizes"})`, ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+img-sizes[^\n]*/) || ["did not run"])[0],
    issues: r.out.split("\n").filter((l) => /^FAIL\s+oversized/.test(l)) });

  // Layout baseline (owner, 2026-11-10: "our change must not affect other places"). Compares every visible text and
  // image on every page at 390/768/1024/1440 px with the last owner-approved build (.audit/baseline-approved.json,
  // re-captured only after the owner approves a round). Every difference is listed: intended ones are expected until
  // the baseline is re-captured; anything else is a leak. Also fails if pixelsnap changed anything at 100% zoom.
  const APPROVED = path.join(".audit", "baseline-approved.json");
  if (fs.existsSync(APPROVED)) {
    r = run("baseline", NODE, ["tools/checks/baseline.mjs", "compare", BASE, APPROVED, path.join(RUN, "baseline-diff.json")], QUICK ? { WIDTHS: "390,1440" } : {});
    const bl = readJson(path.join(RUN, "baseline-diff.json")) || [];
    add({ name: `Layout matches the approved build (${QUICK ? "390, 1440 px" : "390, 768, 1024, 1440 px"})`, ok: r.status === 0, summary: (r.out.match(/(PASS|FAIL)\s+baseline[^\n]*/) || ["did not run"])[0],
      issues: bl.map((x) => ({ where: x.where, list: x.list.slice(0, 30) })) });
  }

  if (!QUICK) {
    r = run("pages", NODE, ["tools/checks/qa.mjs", BASE, path.join(RUN, "qa-pages.json")], { PARTS: "B" });
    const pages = readJson(path.join(RUN, "qa-pages.json"))?.pages || [];
    // Tap targets under 24 px only count on phones and are listed, but text links inside paragraphs are exempt already.
    const bad = pages.map((p) => ({ ...p, list: ["covered", "overlap", "clipped", "imgfill", "tap", "doubled", "floating", "contrast", "sideways"].flatMap((k) => (p[k] || []).map((x) => `${k}: ${x}`)) })).filter((p) => p.list.length);
    add({ name: "Every page, 6 sizes, every scroll position", ok: !bad.length, summary: bad.length ? `${bad.reduce((n, p) => n + p.list.length, 0)} problems on ${bad.length} page/size pairs` : `${pages.length} page/size pairs clean`,
      issues: bad.map((p) => ({ where: `${p.page} at ${p.viewport}`, list: p.list, shot: p.shot })) });
  }

  r = run("interactions", NODE, ["tools/checks/states.mjs", BASE, path.join(RUN, "states.json")], QUICK ? { PAGES: "/,/devlog/,/mods/next-gen-traffic/" } : {});
  const st = readJson(path.join(RUN, "states.json"));
  const stBad = (st?.report || []).flatMap((s) => s.rows.filter((x) => !x.ok).map((x) => ({ where: `${s.scenario} on ${s.path}: step "${x.step}" at ${x.width ?? "?"} px`, list: x.issues || [x.error], shot: x.shot })));
  add({ name: "Interactions (menus, resizes, touch/mouse, scroll, chips, Back, dialogs)", ok: !!st && !stBad.length, summary: st ? `${st.report.length} scenarios, ${stBad.length} failing steps` : "did not run", issues: stBad });

  if (!QUICK) {
    for (const [n, u] of [["home", "/"], ["ngt", "/mods/next-gen-traffic/"]]) {
      run(`lighthouse-${n}`, NODE, [".audit/.node/node_modules/lighthouse/cli/index.js", BASE + u, "--quiet", "--form-factor=mobile", "--only-categories=performance,accessibility,seo,best-practices", "--output=json", "--output=html", `--output-path=${path.join(RUN, "lh-" + n)}`, "--chrome-flags=--headless=new"]);
      const j = readJson(path.join(RUN, `lh-${n}.report.json`));
      const sc = j ? Object.fromEntries(Object.entries(j.categories).map(([k, v]) => [k, Math.round(v.score * 100)])) : null;
      const ok = !!sc && sc.performance >= 85 && sc.accessibility >= 95 && sc.seo === 100;
      add({ name: `Lighthouse mobile: ${u}`, ok, summary: sc ? `performance ${sc.performance}, accessibility ${sc.accessibility}, best practices ${sc["best-practices"]}, SEO ${sc.seo}` : "did not run",
        issues: ok || !j ? [] : Object.values(j.audits).filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== "informative").slice(0, 12).map((a) => `${a.title}${a.displayValue ? ": " + a.displayValue : ""}`), link: `lh-${n}.report.html` });
    }
  }

  // 5. contact sheet for the human eye: every page at the four QA widths (top of page)
  r = run("sheet", NODE, ["tools/checks/doctor-sheet.mjs", BASE, path.join(RUN, "sheet")]);
} finally {
  server.kill();
}

// 6. report
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rel = (f) => (f ? path.relative(RUN, path.resolve(f)).replace(/\\/g, "/") : "");
const failed = checks.filter((c) => !c.ok);
const sheets = fs.existsSync(path.join(RUN, "sheet")) ? fs.readdirSync(path.join(RUN, "sheet")).filter((f) => f.endsWith(".png")).sort() : [];
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Site doctor ${stamp}</title>
<style>
:root{--bg:#0d1014;--fg:#e3e8ee;--mut:#8b97a6;--line:#2a3038;--ok:#7fd18b;--bad:#ff7a7a}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif}
main{max-width:1180px;margin:0 auto;padding:32px 16px 80px}
h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:40px 0 12px}
.mut{color:var(--mut)}.ok{color:var(--ok)}.bad{color:var(--bad)}
table{width:100%;border-collapse:collapse}td{padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.verdict{font-size:22px;font-weight:700;margin:16px 0}
details{border:1px solid var(--line);margin:8px 0;padding:8px 12px}summary{cursor:pointer}
ul{margin:6px 0 10px 18px;padding:0}li{margin:2px 0;word-break:break-word}
img.shot{display:block;max-width:100%;border:1px solid var(--line);margin:8px 0}
.page-row{margin:0 0 20px}.page-row h3{font-size:15px;margin:0 0 6px}.sheet{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:start}.sheet figure{margin:0}.sheet img{display:block;width:100%;height:260px;object-fit:contain;object-position:top;background:#05070a;border:1px solid var(--line)}@media (max-width:700px){.sheet{grid-template-columns:repeat(2,minmax(0,1fr))}}
figcaption{font-size:13px;color:var(--mut)}a{color:var(--fg)}
</style><main>
<h1>Site doctor</h1><div class="mut">${esc(stamp)} · ${QUICK ? "quick run" : "full run"} · build ${esc(spawnSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).stdout.trim())}</div>
<div class="verdict ${failed.length ? "bad" : "ok"}">${failed.length ? `${failed.length} of ${checks.length} checks found problems` : `All ${checks.length} checks pass: nothing to look at`}</div>
<table>${checks.map((c) => `<tr><td class="${c.ok ? "ok" : "bad"}">${c.ok ? "PASS" : "FAIL"}</td><td>${esc(c.name)}<div class="mut">${esc(c.summary)}${c.link ? ` · <a href="${c.link}">full report</a>` : ""}</div></td></tr>`).join("")}</table>
${failed.length ? `<h2>Problems</h2>${failed.map((c) => `<h3>${esc(c.name)}</h3>${c.issues.map((i) => typeof i === "string" ? `<ul><li>${esc(i)}</li></ul>` : `<details open><summary>${esc(i.where)} (${i.list.length})</summary><ul>${i.list.slice(0, 12).map((x) => `<li>${esc(x)}</li>`).join("")}${i.list.length > 12 ? `<li class="mut">+${i.list.length - 12} more</li>` : ""}</ul>${i.shot ? `<img class="shot" loading="lazy" src="${esc(rel(i.shot))}" alt="">` : ""}</details>`).join("")}`).join("")}` : ""}
<h2>For your eyes</h2><p class="mut">Scripts measure geometry; they can't tell whether something looks good. Every page at the four QA widths:</p>
${[...new Set(sheets.map((f) => f.replace(/-\d+\.png$/, "")))].map((pg) => `<div class="page-row"><h3>${esc(pg)}</h3><div class="sheet">${["1440", "1024", "768", "390"].map((w) => sheets.includes(`${pg}-${w}.png`) ? `<figure><a href="sheet/${pg}-${w}.png"><img loading="lazy" src="sheet/${pg}-${w}.png" alt=""></a><figcaption>${w} px</figcaption></figure>` : "").join("")}</div></div>`).join("")}
</main></html>`;
fs.writeFileSync(path.join(RUN, "report.html"), html);
fs.writeFileSync(path.join(RUN, "summary.json"), JSON.stringify({ stamp, quick: QUICK, checks: checks.map(({ name, ok, summary }) => ({ name, ok, summary })) }, null, 2));
fs.mkdirSync(".audit/doctor", { recursive: true });
fs.writeFileSync(".audit/doctor/latest.txt", path.join(RUN, "report.html"));
log(`\n${failed.length ? "FAIL" : "PASS"}  doctor: ${checks.length - failed.length}/${checks.length} checks pass -> ${path.join(RUN, "report.html")}`);
if (OPEN) spawn(process.platform === "win32" ? "explorer.exe" : "xdg-open", [path.join(RUN, "report.html")], { detached: true, stdio: "ignore" }).unref();
process.exit(failed.length ? 1 : 0);
