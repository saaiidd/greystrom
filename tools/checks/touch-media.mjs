// Spec 12 check 9, the touch half: the hero, the before/after slider and the lightbox work by touch on a phone.
// The NGT page has no gallery or before/after pairs until the owner sends them, so this runs against a fixture build
// (tools/checks/touch-media-build.mjs: the NGT key image fills one pair and three tiles, built into .audit only).
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/touch-media.mjs [base]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.argv[2] || "http://127.0.0.1:4630";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {} });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
const swipe = async (x0, y0, x1, y1, steps = 10) => {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await p.waitForTimeout(16); }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};
const results = [];
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " (" + detail + ")" : ""}`); };

// 1. Hero: a finger swipe moves the page past the hero.
await p.goto(base + "/", { waitUntil: "load" }); await p.waitForTimeout(1500);
const y0 = await p.evaluate(() => scrollY);
await swipe(195, 700, 195, 200); await p.waitForTimeout(1500);
const y1 = await p.evaluate(() => scrollY);
check("hero: a swipe scrolls the page", y1 > y0 + 100, `scrollY ${Math.round(y0)} -> ${Math.round(y1)}`);

// 2. Before/after: dragging the handle by touch moves the split.
await p.goto(base + "/mods/next-gen-traffic/", { waitUntil: "load" }); await p.waitForTimeout(1200);
const cmp = p.locator("main [data-cmp]").first();
if (!(await cmp.count())) check("before/after: slider present", false, "no [data-cmp] on the page");
else {
  await cmp.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500); // pair loads, then .is-hold lifts
  const box = await cmp.boundingBox();
  const before = await p.evaluate(() => document.querySelector("main [data-cmp-handle]").getAttribute("aria-valuenow"));
  const yBefore = await p.evaluate(() => scrollY);
  await swipe(box.x + box.width / 2, box.y + box.height / 2, box.x + box.width * 0.2, box.y + box.height / 2, 12);
  await p.waitForTimeout(500);
  const after = await p.evaluate(() => document.querySelector("main [data-cmp-handle]").getAttribute("aria-valuenow"));
  const yAfter = await p.evaluate(() => scrollY);
  check("before/after: a touch drag moves the split", Number(after) < Number(before) - 10, `aria-valuenow ${before} -> ${after}`);
  check("before/after: a sideways drag does not scroll the page", Math.abs(yAfter - yBefore) < 3, `scrollY ${Math.round(yBefore)} -> ${Math.round(yAfter)}`);
}

// 3. Lightbox. Like the reference site, the gallery's before/after pairs come first and a swipe on a pair drags its split, so
//    ordinary images are swiped and a pair is left with the arrow buttons.
const tiles = p.locator("[data-lb-open]");
if (!(await tiles.count())) check("lightbox: gallery present", false, "no [data-lb-open]");
else {
  const count = () => p.evaluate(() => document.querySelector("[data-lb-current]")?.textContent.trim());
  const isCmp = () => p.evaluate(() => { const s = [...document.querySelectorAll(".lb__slide")]; const i = Number(document.querySelector("[data-lb-current]")?.textContent) - 1; return !!s[i]?.classList.contains("is-cmp"); });
  // a) open the first tile (a before/after pair in the fixture): the next arrow works by touch
  await tiles.first().scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
  await tiles.first().tap(); await p.waitForTimeout(900);
  const open = await p.evaluate(() => document.querySelector("[data-lb]")?.open);
  const c1 = await count();
  check("lightbox: a tap opens it at the tapped item", open === true && c1 === "01", `open=${open} counter=${c1}`);
  if (await isCmp()) {
    await p.locator("[data-lb-next]").first().tap(); await p.waitForTimeout(900);
    const c2 = await count();
    check("lightbox: on a before/after slide the next arrow works by touch", c2 === "02", `counter ${c1} -> ${c2}`);
  }
  // b) on an ordinary image a swipe moves to the next one
  const c3 = await count();
  if (!(await isCmp())) {
    await swipe(320, 420, 60, 420, 10); await p.waitForTimeout(900);
    const c4 = await count();
    check("lightbox: on an image a swipe moves to the next one", Number(c4) === Number(c3) + 1, `counter ${c3} -> ${c4}`);
  } else check("lightbox: an ordinary image slide to swipe", false, "still on a before/after slide");
  await p.locator("[data-lb-close]").first().tap(); await p.waitForTimeout(900);
  const closed = await p.evaluate(() => !document.querySelector("[data-lb]")?.open);
  check("lightbox: the close button closes it by touch", closed);
}
await b.close();
process.exit(results.every(Boolean) ? 0 : 1);
