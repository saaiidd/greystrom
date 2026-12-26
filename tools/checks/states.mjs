// Interaction-state QA (owner 2026-11-10: "take consideration for everything for our entire page and every component").
// qa.mjs checks still snapshots; this drives every interactive component and re-runs the same layout probe after
// EVERY step, so it catches what only appears after using the page:
//   - menus: phone burger, the Mods panel inside it, the desktop Mods mega menu (open, close, Escape)
//   - resizing across breakpoints while a menu is open or just closed (phone <-> tablet <-> desktop)
//   - a touch phone switching to a desktop mouse (what the preview pane's viewport switch does)
//   - scrolling down and back up (nav hides, then peeks): nav parts must never float over content (probe B8)
//   - devlog filter chips: the page must not jump
//   - Back after following a nav link (restored page)
//   - mod page: FAQ open, lightbox / trailer when present
// After each step: probe (covered, overlap, clipped, image fill, tap size, doubled, floating, sideways) plus
//   LEFTOVER: a closed menu or dialog must not still be painting anything (topmost-element test at its parts),
//   JUMP: steps marked "still" must not change the scroll position.
//   PAGE END: the page must end at the footer; anything that drops into the flow below it (the custom cursor's
//             SVG after a mouse->touch switch added 440 px of blank scroll, owner 2026-11-10) fails.
//   env MUTATE_TAIL=1 plants a 440 px block after the footer to prove the PAGE END check fires.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/states.mjs [base] [outJson]   (env PAGES=/,/devlog/)
import { createRequire } from "node:module";
import fs from "node:fs";
import { probe } from "./probe.mjs";
const { chromium } = createRequire(import.meta.url)("playwright-core");

const base = process.argv[2] || "http://127.0.0.1:4600";
const outFile = process.argv[3] || ".audit/states.json";
const PAGES = (process.env.PAGES || "/,/mods/next-gen-traffic/,/devlog/,/guides/,/about/").split(",");
const PHONE = [390, 844], TABLET = [900, 900], DESK = [1240, 800];

// Closed overlays must paint nothing: if the topmost element at one of their parts is inside them, they leaked.
function leftovers() {
  const out = [];
  const html = document.documentElement;
  const roots = [
    { name: "mods mega menu", el: document.querySelector("#mods-mega"), open: html.classList.contains("mods-open") || html.classList.contains("mods-closing") },
    { name: "phone menu", el: document.querySelector("#nav-menu"), open: html.classList.contains("nav-open") || innerWidth >= 768 },
    { name: "phone Mods panel", el: document.querySelector(".mods-sub"), open: innerWidth < 768 && html.classList.contains("nav-open") && !!document.querySelector(".mods-nav.is-sub-open") },
    ...[...document.querySelectorAll("dialog")].map((d) => ({ name: "dialog." + d.className.split(" ")[0], el: d, open: d.open })),
  ];
  for (const r of roots) {
    if (!r.el || r.open) continue;
    for (const part of r.el.querySelectorAll("a, img, span, p, h2, h3, button")) {
      const b = part.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue;
      const top = document.elementFromPoint(Math.min(innerWidth - 1, b.left + b.width / 2), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)));
      if (top && r.el.contains(top) && getComputedStyle(top).visibility !== "hidden" && parseFloat(getComputedStyle(top).opacity) > 0.05) {
        out.push(`${r.name} is closed but still shows ${top.tagName.toLowerCase()}.${(top.className.baseVal ?? top.className).toString().split(" ")[0]} "${(top.textContent || "").trim().slice(0, 30)}"`);
        break;
      }
    }
  }
  return out;
}

// A revealed nav (links showing) must show its logo too (owner 2026-11-10: hover peek on Home had no logo).
function navWhole() {
  if (innerWidth < 768) return [];
  const op = (e) => { let o = 1; for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === "none" || c.visibility === "hidden") return 0; o *= parseFloat(c.opacity); } return o; };
  const links = document.querySelector(".nav__menu"), brand = document.querySelector(".nav__brand");
  return links && brand && op(links) > 0.6 && op(brand) < 0.4 ? [`the nav links show (opacity ${op(links).toFixed(2)}) but the logo does not (${op(brand).toFixed(2)})`] : [];
}

// DEAD CLICKS: inside an open menu or dialog, every visible link/button must receive the click at its centre
// (owner 2026-11-10: after scrolling, the phone menu's Mods cards looked fine but ignored taps).
function deadClicks() {
  const html = document.documentElement, out = [];
  const roots = [html.classList.contains("nav-open") && document.querySelector("#nav-menu"), html.classList.contains("mods-open") && document.querySelector("#mods-mega"), ...document.querySelectorAll("dialog[open]")].filter(Boolean);
  for (const root of roots) for (const el of root.querySelectorAll("a[href], button")) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight || cs.visibility === "hidden") continue;
    let op = 1; for (let x = el; x && x !== html; x = x.parentElement) op *= parseFloat(getComputedStyle(x).opacity); if (op < 0.3) continue;
    // Skip links clipped out of view by an overflow:hidden/clip ancestor (a collapsing Mods panel).
    const cx = r.left + Math.min(40, r.width / 2), cy = r.top + r.height / 2;
    let clipped = false;
    for (let x = el.parentElement; x && x !== html; x = x.parentElement) { const c = getComputedStyle(x); if (!/hidden|clip/.test(c.overflowX + c.overflowY)) continue; const b = x.getBoundingClientRect(); if (cx < b.left || cx > b.right || cy < b.top || cy > b.bottom) { clipped = true; break; } }
    if (clipped) continue;
    const t = document.elementFromPoint(Math.min(innerWidth - 1, r.left + Math.min(40, r.width / 2)), Math.min(innerHeight - 1, r.top + r.height / 2));
    if (!t || !(el === t || el.contains(t))) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30)}" looks clickable but the click lands on ${t ? t.tagName.toLowerCase() + "." + (t.className.baseVal ?? t.className).toString().split(" ")[0] : "nothing"}`);
  }
  return out;
}

function pageEnd() {
  const f = document.querySelector(".footer-wrap, footer");
  if (!f) return [];
  const end = f.getBoundingClientRect().bottom + scrollY, doc = document.documentElement.scrollHeight;
  return doc - end > 8 ? [`the page continues ${Math.round(doc - end)} px below the footer`] : [];
}

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const report = [];
let fails = 0;
fs.mkdirSync(".audit/states", { recursive: true });

async function scenario(name, path, startSize, steps, { touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: startSize[0], height: startSize[1] }, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
  const cdp = await ctx.newCDPSession(page);
  await page.goto(base + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);
  if (process.env.MUTATE_TAIL) await page.evaluate(() => { const d = document.createElement("div"); d.style.height = "440px"; document.body.append(d); });
  const rows = [];
  for (const s of steps) {
    const before = await page.evaluate(() => scrollY);
    let skipped = false;
    try { skipped = (await s.do(page, cdp)) === "skip"; } catch (e) { rows.push({ step: s.name, error: e.message.split("\n")[0] }); fails++; continue; }
    if (skipped) continue;
    await page.waitForTimeout(s.wait ?? 900);
    const w = page.viewportSize().width;
    const frame = await page.screenshot(); // same moment as the measurement below
    // While a menu or dialog is open, judge only the overlay: covering the page is its job.
    const scope = s.scope || (await page.evaluate(() => document.querySelector("dialog[open]") ? "dialog[open]" : document.documentElement.matches(".nav-open, .mods-open") ? "#site-nav" : null));
    const r = await page.evaluate(probe, { includeFixed: !!scope || (await page.evaluate(() => scrollY)) < 10, header: false, phone: w < 768, scopeSel: scope || undefined, floating: !scope });
    const issues = [
      ...["covered", "overlap", "clipped", "imgfill", "tap", "doubled", "floating", "contrast"].flatMap((k) => r[k].map((x) => `${k}: ${x}`)),
      ...(r.sideways ? [`sideways: ${r.sideways}`] : []),
      ...(s.leftovers !== false ? (await page.evaluate(leftovers)).map((x) => `leftover: ${x}`) : []),
      ...(await page.evaluate(pageEnd)).map((x) => `page end: ${x}`),
      ...(await page.evaluate(navWhole)).map((x) => `nav: ${x}`),
      ...(await page.evaluate(deadClicks)).map((x) => `dead click: ${x}`),
    ];
    const after = await page.evaluate(() => scrollY);
    if (s.still && Math.abs(after - before) > 2) issues.push(`jump: scroll moved ${Math.round(before)} -> ${Math.round(after)} on a step that should not scroll`);
    // Tap sizes are qa.mjs's job (static); here they only repeat, so keep them out of the state verdict.
    const real = issues.filter((x) => !x.startsWith("tap:"));
    if (real.length) {
      fails++;
      const shot = `.audit/states/${name.replace(/[^a-z0-9]+/gi, "-")}-${rows.length}.png`;
      fs.writeFileSync(shot, frame);
      rows.push({ step: s.name, width: w, issues: real, shot });
    } else rows.push({ step: s.name, width: w, ok: true });
  }
  report.push({ scenario: name, path, rows });
  const bad = rows.filter((r) => !r.ok);
  console.log(`${bad.length ? "FAIL" : "PASS"}  ${name} ${path}${bad.length ? "\n   " + bad.flatMap((b) => (b.issues || [b.error]).slice(0, 3).map((x) => `[${b.step} @${b.width}] ${x}`)).join("\n   ") : ""}`);
  await ctx.close();
}

// ---- steps ----
const click = (sel, name = "click " + sel, opts = {}) => ({ name, ...opts, do: async (p) => { const l = p.locator(sel).first(); if (!(await l.count()) || !(await l.isVisible())) return "skip"; await l.click(); } });
const tap = (sel, name = "tap " + sel, opts = {}) => ({ name, ...opts, do: async (p) => { const l = p.locator(sel).first(); if (!(await l.count()) || !(await l.isVisible())) return "skip"; await l.tap(); } });
const key = (k) => ({ name: "key " + k, do: (p) => p.keyboard.press(k) });
const resize = ([w, h]) => ({ name: `resize ${w}x${h}`, wait: 1200, do: (p) => p.setViewportSize({ width: w, height: h }) });
const wheel = (dy) => ({ name: `scroll ${dy > 0 ? "down" : "up"} ${Math.abs(dy)}`, wait: 1200, do: async (p) => { await p.mouse.move(200, 400); await p.mouse.wheel(0, dy); } });
const hoverTop = { name: "hover at the top (nav peek)", wait: 900, do: async (p) => { await p.mouse.move(600, 500); await p.mouse.move(600, 40, { steps: 4 }); } };
const hoverAway = { name: "move away from the top", wait: 900, do: async (p) => { await p.mouse.move(600, 500, { steps: 4 }); } };
const toDesktopMouse = { name: "touch phone -> desktop mouse", wait: 1400, do: async (p, cdp) => {
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: DESK[0], height: DESK[1], deviceScaleFactor: 1, mobile: false });
  await p.setViewportSize({ width: DESK[0], height: DESK[1] });
} };
const back = { name: "follow Devlog link, then Back", wait: 1500, do: async (p) => {
  const l = p.locator('.nav__menu a[href="/devlog/"]').first();
  if (!(await l.isVisible())) return "skip";
  await Promise.all([p.waitForURL(/\/devlog\//), l.click()]);
  await p.waitForTimeout(800);
  await p.goBack({ waitUntil: "load" });
} };

// The Mods menu exists only with two or more mods (src/data/mods.ts). With one mod its steps are skipped, and only then:
// acceptance.mjs then checks that the plain link to the mod is there instead.
const ifMods = (step) => ({ ...step, do: async (p, cdp) => (await p.locator("[data-mods-nav]").count()) ? step.do(p, cdp) : "skip" });
const modsClick = (...a) => ifMods(click(...a));
const modsTap = (...a) => ifMods(tap(...a));

for (const path of PAGES) {
  // phone: burger, its Mods panel, close, then widen while open / after close
  await scenario("phone menu", path, PHONE, [
    click("[data-burger]", "open burger", { scope: "#site-nav" }),
    modsClick("#nav-menu [data-mods-toggle]", "open Mods in menu", { scope: "#site-nav" }),
    modsClick("#nav-menu [data-mods-toggle]", "close Mods in menu", { scope: "#site-nav" }),
    click("[data-burger]", "close burger", { still: true }),
    resize(DESK), wheel(1200), wheel(-300), resize(PHONE),
  ]);
  await scenario("phone menu after scrolling down", path, PHONE, [
    wheel(2500),
    click("[data-burger]", "open burger", { scope: "#site-nav" }),
    modsClick("#nav-menu [data-mods-toggle]", "open Mods in menu", { scope: "#site-nav" }),
  ]);
  await scenario("phone menu left open, then wider", path, PHONE, [
    click("[data-burger]", "open burger", { scope: "#site-nav" }),
    modsClick("#nav-menu [data-mods-toggle]", "open Mods in menu", { scope: "#site-nav" }),
    resize(TABLET), resize(DESK), resize(PHONE),
  ]);
  await scenario("touch phone -> desktop", path, PHONE, [
    tap("[data-burger]", "tap burger", { scope: "#site-nav" }),
    modsTap("#nav-menu [data-mods-toggle]", "tap Mods in menu", { scope: "#site-nav" }),
    tap("[data-burger]", "tap burger closed"),
    toDesktopMouse, wheel(1200), wheel(-300),
  ], { touch: true });
  // a mouse desktop switching to a touch phone without a reload (DevTools device mode, convertible tablets)
  await scenario("desktop mouse -> touch phone", path, DESK, [
    { name: "desktop mouse -> touch phone", wait: 1500, do: async (p, cdp) => {
      await p.mouse.move(600, 400);
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: 440, height: 956, deviceScaleFactor: 3, mobile: true });
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
      await p.setViewportSize({ width: 440, height: 956 });
    } },
    wheel(3000), wheel(-500),
  ]);
  // desktop + tablet: mega menu open/close/Escape, open then resize, scroll hide/peek, Back
  for (const [label, size] of [["desktop", DESK], ["tablet", TABLET]]) {
    await scenario(`${label} mega menu`, path, size, [
      modsClick("[data-mods-toggle]", "open Mods mega", { scope: "#mods-mega" }),
      key("Escape"),
      modsClick("[data-mods-toggle]", "open Mods mega again", { scope: "#mods-mega" }),
      modsClick("[data-mods-toggle]", "close Mods mega by its button", { still: true }),
      modsClick("[data-mods-toggle]", "open Mods mega, then resize", { scope: "#mods-mega" }),
      resize(PHONE), resize(size),
      key("Escape"), // the open menu swallows the wheel (it closes instead of scrolling): close it first
      wheel(1500), hoverTop, hoverAway, wheel(-300), wheel(-5000),
      back,
    ]);
  }
}
// smallest phones: the phone Mods panel must fit at 320 px (badges ran past the edge beside a thumb)
await scenario("small phone menu", "/", [320, 640], [
  click("[data-burger]", "open burger", { scope: "#site-nav" }),
  modsClick("#nav-menu [data-mods-toggle]", "open Mods in menu", { scope: "#site-nav" }),
]);
// devlog chips: filter without moving the page
await scenario("devlog chips", "/devlog/", DESK, ["ngt", "brand", "all"].map((c) => click(`[data-chip="${c}"]`, `chip ${c}`, { still: true })));
await scenario("devlog chips phone", "/devlog/", PHONE, ["ngt", "brand", "all"].map((c) => click(`[data-chip="${c}"]`, `chip ${c}`, { still: true })));
// mod page widgets
for (const size of [DESK, PHONE]) {
  await scenario(`mod widgets ${size[0]}`, "/mods/next-gen-traffic/", size, [
    { name: "open every FAQ", do: async (p) => { await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))); } },
    click("[data-lb-open]", "open lightbox", { scope: "[data-lb]" }), key("Escape"),
    click("[data-trailer] ~ * [data-trailer-open], [data-trailer-open]", "open trailer", { scope: "[data-trailer]" }), key("Escape"),
  ]);
}

await browser.close();
fs.writeFileSync(outFile, JSON.stringify({ fails, report }, null, 2));
console.log(`${fails ? "FAIL" : "PASS"}  states: ${report.length} scenarios, ${fails} failing steps -> ${outFile}`);
