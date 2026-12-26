// Spec §12 browser checks 3, 4, 7 (status/noindex/reduced), 8, 9 against a served build.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/acceptance.mjs [base] [outJson]
// Each check prints PASS/FAIL with its evidence; the JSON keeps everything.
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright-core");

const base = process.argv[2] || "http://127.0.0.1:4600";
const outFile = process.argv[3] || ".audit/acceptance.json";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PAGES = ["/", "/mods/next-gen-traffic/", "/devlog/", "/devlog/ikigai-is-now-greystrom/",
  "/guides/", "/guides/next-gen-traffic/install/", "/guides/next-gen-traffic/nve-compatibility/", "/guides/next-gen-traffic/troubleshooting/",
  "/tools/", "/about/", "/privacy/", "/terms/"];
const results = {};
const browser = await chromium.launch({ executablePath: CHROME });
const want = (n) => !process.env.CHECKS || process.env.CHECKS.split(",").includes(String(n));
const report = (name, pass, evidence) => { results[name] = { pass, evidence }; console.log(`${pass ? "PASS" : "FAIL"}  ${name}`); };

async function open(path, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: opts.w || 1440, height: opts.h || 900 }, javaScriptEnabled: opts.js !== false, reducedMotion: opts.reduce ? "reduce" : "no-preference", hasTouch: !!opts.touch, isMobile: !!opts.touch });
  const page = await ctx.newPage();
  const resp = await page.goto(base + path, { waitUntil: "load" });
  return { ctx, page, resp };
}
async function settle(page, h = 900) {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += h) { await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y); await page.waitForTimeout(150); }
  await page.waitForTimeout(2200);
}

// ---------- Check 3: fonts ----------
if (want(3)) {
  const bad = [], counted = { pixel: 0, body: 0 };
  for (const w of [1440, 390]) {
    for (const p of PAGES) {
      const { ctx, page } = await open(p, { w, h: w === 390 ? 844 : 900 });
      await page.evaluate(() => document.fonts.ready);
      await settle(page, w === 390 ? 844 : 900);
      const r = await page.evaluate(() => {
        const out = { bad: [], pixel: 0, body: 0, loaded: document.fonts.check('16px "Greystrom Pixel"') };
        const fam = (el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim();
        const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !el.closest(".sr-only,[hidden]"); };
        const mustPixel = 'h1,h2,h3,h4,.nav__menu a,.mods-nav__trigger,.btn,.badge,.tag,button:not(.mgal__hit):not([data-lb-open]),.mod-cell,.mcard__name,.pcard__title,.chip,.mstats__item,.tier__name,.tier__num,.step__title,.footer__left a,.footer__bar,.mfaq__q';
        const mustBody = '.legal__text p,.legal__text li,.mfaq__a p,.mover__body p:not(.mover__formerly),.mfeat__text p,.phead__intro,.mcard__line,.pcard__sum,.gcard__sum';
        for (const el of document.querySelectorAll(mustPixel)) {
          if (!visible(el) || !el.textContent.trim() || el.closest(".legal__note,.draft-note,.pending")) continue;
          if (fam(el) !== "Greystrom Pixel") out.bad.push(`${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 30)}" -> ${fam(el)}`);
        }
        for (const el of document.querySelectorAll(mustBody)) {
          if (!visible(el) || !el.textContent.trim()) continue;
          if (fam(el) !== "Satoshi") out.bad.push(`${el.tagName}.${el.className} body text -> ${fam(el)}`);
        }
        for (const el of document.querySelectorAll("body *")) {
          if (!visible(el) || !hasText(el)) continue;
          const f = fam(el);
          if (f === "Greystrom Pixel") { out.pixel++; const fs = parseFloat(getComputedStyle(el).fontSize); if (Math.abs(fs / 8 - Math.round(fs / 8)) > 0.001) out.bad.push(`size ${fs}px not a multiple of 8: ${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 24)}"`); }
          if (f === "Satoshi") out.body++;
        }
        if (!out.loaded) out.bad.push("Greystrom Pixel not loaded");
        return out;
      });
      counted.pixel += r.pixel; counted.body += r.body;
      r.bad.forEach((b) => bad.push(`${w} ${p}: ${b}`));
      await ctx.close();
    }
  }
  report("3 fonts (pixel roles, Satoshi long text, sizes multiple of 8)", bad.length === 0, { textElementsPixel: counted.pixel, textElementsSatoshi: counted.body, problems: bad.slice(0, 60) });
}

// ---------- Check 4: real HTML (JS off) ----------
if (want(4)) {
  const rows = [];
  let ok = true;
  for (const p of PAGES) {
    const on = await open(p);
    await settle(on.page);
    const onText = await on.page.evaluate(() => document.querySelector("main").innerText);
    await on.ctx.close();
    const off = await open(p, { js: false });
    const offText = await off.page.evaluate(() => document.querySelector("main").innerText);
    const fromHtml = await off.page.evaluate(() => document.querySelector("main").textContent.replace(/\s+/g, " ").trim().length);
    await off.ctx.close();
    const words = (t) => new Set(t.toUpperCase().match(/[A-Z0-9]{3,}/g) || []);
    const offW = words(offText);
    const missing = [...words(onText)].filter((w) => !offW.has(w));
    const pass = missing.length === 0 && offText.trim().length > 0;
    if (!pass) ok = false;
    rows.push({ page: p, jsOffVisibleChars: offText.trim().length, jsOnVisibleChars: onText.trim().length, htmlTextChars: fromHtml, wordsMissingWithJsOff: missing.slice(0, 15) });
  }
  report("4 real HTML: every page shows its full text with JS off", ok, rows);
}

// ---------- Check 7 (HTTP part): 404 status + noindex + final state ----------
if (want(7)) {
  const { ctx, page, resp } = await open("/this-page-does-not-exist/");
  const status = resp.status();
  const robots = await page.evaluate(() => document.querySelector('meta[name="robots"]')?.content || "");
  await ctx.close();
  const red = await open("/nope/", { reduce: true });
  await red.page.waitForTimeout(600);
  const redText = await red.page.evaluate(() => document.body.innerText);
  const anims = await red.page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  await red.ctx.close();
  const off = await open("/nope/", { js: false });
  const offText = await off.page.evaluate(() => document.body.innerText);
  await off.ctx.close();
  const pass = status === 404 && /noindex/.test(robots) && /404 · PAGE NOT FOUND/i.test(redText) && anims === 0 && /404 · PAGE NOT FOUND/i.test(offText) && /Back to home/i.test(offText);
  report("7 404: HTTP 404 + noindex + reduced-motion final state + JS-off text", pass, { status, robots, reducedRunningAnimations: anims, reducedShowsFinal: /404 · PAGE NOT FOUND/i.test(redText), jsOffShowsFinal: /404 · PAGE NOT FOUND/i.test(offText) });
}

// ---------- Check 8: reduced motion everywhere ----------
if (want(8)) {
  const rows = [];
  let ok = true;
  for (const p of PAGES) {
    const { ctx, page } = await open(p, { reduce: true });
    await page.waitForTimeout(300);
    // Headings must show their final text at once (no scramble / decode).
    const headsEarly = await page.evaluate(() => [...document.querySelectorAll("h1,h2,[data-decode]")].map((h) => h.textContent.trim()));
    await settle(page);
    const r = await page.evaluate(() => {
      const running = document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations === Infinity || a.effect?.getComputedTiming().duration > 0));
      const names = running.map((a) => a.animationName || a.constructor.name + ":" + (a.effect?.target?.className || ""));
      const foot = document.querySelector("[data-footer-inner]");
      const footT = foot ? getComputedStyle(foot).transform : "none";
      const slides = [...document.querySelectorAll(".slide__img")].map((i) => i.getAnimations().length).reduce((a, b) => a + b, 0);
      return { running: names, footerTransform: footT, slideAnimations: slides, heads: [...document.querySelectorAll("h1,h2,[data-decode]")].map((h) => h.textContent.trim()) };
    });
    // Glitch: hovering a button must not start an animation.
    const btn = await page.$(".btn, .nav__menu a");
    let hoverAnims = 0, hovered = !btn;
    // Back to the top first: at the page bottom the nav is hidden, the hover never landed and each page waited 30 s.
    if (btn) { await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })); await page.waitForTimeout(500); hovered = await btn.hover({ timeout: 5000 }).then(() => true, () => false); hoverAnims = await page.evaluate(() => document.getAnimations().filter((a) => a.animationName === "px-glitch").length); }
    const scrambled = headsEarly.filter((t, i) => t !== r.heads[i]);
    const parallax = r.footerTransform !== "none" && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(r.footerTransform);
    const pass = r.running.length === 0 && !parallax && r.slideAnimations === 0 && hovered && hoverAnims === 0 && scrambled.length === 0;
    if (!pass) ok = false;
    rows.push({ page: p, runningAnimations: r.running, footerParallax: parallax, slideAnimations: r.slideAnimations, buttonHovered: hovered, glitchOnHover: hoverAnims, headingsChangedAfterLoad: scrambled });
    await ctx.close();
  }
  report("8 reduced motion: no scramble, pan, glitch, parallax or running animation", ok, rows);
}

// ---------- Check 9: mobile 375 ----------
if (want(9)) {
  const rows = [];
  let ok = true;
  for (const p of PAGES) {
    const { ctx, page } = await open(p, { w: 375, h: 812, touch: true });
    await settle(page, 812);
    const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    const pass = r.sw <= r.cw;
    if (!pass) ok = false;
    rows.push({ page: p, scrollWidth: r.sw, clientWidth: r.cw });
    await ctx.close();
  }
  // Nav menu by touch
  const { ctx, page } = await open("/", { w: 375, h: 812, touch: true });
  await page.waitForTimeout(800);
  await page.tap("[data-burger]");
  await page.waitForTimeout(800);
  const menu = await page.evaluate(() => ({ open: document.documentElement.classList.contains("nav-open"), links: [...document.querySelectorAll("#nav-menu a")].filter((a) => a.getBoundingClientRect().height > 0).map((a) => a.textContent.trim()) }));
  // With one mod there is no Mods menu: the first link must then be the mod itself.
  const hasMods = await page.evaluate(() => !!document.querySelector("[data-mods-nav]"));
  if (hasMods) await page.tap("[data-mods-toggle]");
  await page.waitForTimeout(700);
  const sub = await page.evaluate(() => { const n = document.querySelector("[data-mods-nav]"); return n ? n.classList.contains("is-sub-open") : !!document.querySelector('.nav__links > a[href="/mods/next-gen-traffic/"]'); });
  await page.tap("[data-burger]");
  await page.waitForTimeout(800);
  const closed = await page.evaluate(() => !document.documentElement.classList.contains("nav-open"));
  await ctx.close();
  const menuPass = menu.open && menu.links.length >= 5 && sub && closed;
  if (!menuPass) ok = false;
  report("9 mobile 375: no horizontal scroll on any page, nav menu works by touch", ok, { pages: rows, menu: { ...menu, modsSubmenuOpens: sub, closesAgain: closed } });
}

await browser.close();
fs.mkdirSync(".audit", { recursive: true });
const prev = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : {};
fs.writeFileSync(outFile, JSON.stringify({ ...prev, ...results }, null, 2));
console.log("->", outFile);
