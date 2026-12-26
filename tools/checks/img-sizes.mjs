// Image file size vs on-screen size (2026-11-12, after Lighthouse found a 1280 px file in a 250 px menu card).
// Loads every page at phone/tablet/desktop sizes and densities, scrolls so lazy images load, and checks each <img>
// that has a srcset (directly or through <picture><source>):
//   needed    = drawn width x devicePixelRatio. object-fit: cover is accounted for: a cropped image is drawn wider
//               (or taller) than its box.
//   best      = the smallest listed file at least that wide (or the largest, if none is)
//   oversized = the browser fetched a bigger file than `best` -> `sizes` claims more width than the layout has
//   blurry    = the fetched file is narrower than needed while a wider one is listed -> `sizes` claims too little
// Small slack: a file within 10% of `best` is accepted (browsers may round up). Images not loaded yet are skipped.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/img-sizes.mjs <base-url> [--quick] [page ...]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const args = process.argv.slice(2);
const base = args[0];
const QUICK = args.includes("--quick");
const only = args.slice(1).filter((a) => a.startsWith("/"));
const ALL = ["/", "/mods/next-gen-traffic/", "/about/", "/guides/", "/devlog/", "/devlog/ikigai-is-now-greystrom/", "/tools/"];
const PAGES = only.length ? only : QUICK ? ["/", "/mods/next-gen-traffic/"] : ALL;
const SIZES = QUICK ? [[1440, 900, 1], [390, 844, 2]] : [[1440, 900, 1], [1440, 900, 2], [1024, 768, 1], [768, 1024, 2], [390, 844, 2], [390, 844, 3]];

const probe = () => [...document.querySelectorAll("img")].flatMap((img) => {
  if (!img.complete || !img.currentSrc || !img.naturalWidth) return [];
  const pic = img.parentElement?.tagName === "PICTURE" ? img.parentElement : null;
  const ext = (img.currentSrc.match(/\.(avif|webp|jpe?g|png)(\?|$)/i) || [])[1];
  const src = pic && [...pic.querySelectorAll("source")].find((s) => ext && s.srcset.includes("." + ext)) ;
  const srcset = src?.srcset || img.srcset;
  if (!srcset) return [];
  const cands = srcset.split(",").map((c) => c.trim().split(/\s+/)).filter((p) => /w$/.test(p[1] || "")).map((p) => ({ url: p[0], w: parseInt(p[1]) }));
  if (cands.length < 2) return [];
  const r = img.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return [];
  const cs = getComputedStyle(img), ratio = img.naturalWidth / img.naturalHeight;
  let drawn = r.width;
  if (cs.objectFit === "cover") drawn = Math.max(r.width, r.height * ratio);
  const chosen = cands.find((c) => img.currentSrc.endsWith(c.url.replace(/^\.?\//, "/"))) || cands.find((c) => img.currentSrc.includes(c.url));
  if (!chosen) return [];
  const needed = drawn * devicePixelRatio;
  const sorted = [...cands].sort((a, b) => a.w - b.w);
  const best = sorted.find((c) => c.w >= needed) || sorted[sorted.length - 1];
  const label = `${img.className || img.parentElement?.className || "img"}`.split(" ")[0] + " " + chosen.url.split("/").pop();
  // The same file already shown by a bigger image on the page (e.g. the mod hero and its menu card): the browser
  // reuses the downloaded file instead of fetching a smaller one, so no extra bytes. Not a sizes problem.
  //   Only when that other image itself needs a file this wide; otherwise both are oversized and this one is reported.
  const need = (o) => { const b = o.getBoundingClientRect(), s = getComputedStyle(o), q = o.naturalWidth / o.naturalHeight;
    return (s.objectFit === "cover" ? Math.max(b.width, b.height * q) : b.width) * devicePixelRatio; };
  const shared = [...document.querySelectorAll("img")].some((o) => o !== img && o.currentSrc === img.currentSrc && need(o) > best.w);
  if (chosen.w > best.w * 1.1 && !shared) return [{ kind: "oversized", label, chosen: chosen.w, best: best.w, needed: Math.round(needed), sizes: src?.sizes || img.sizes }];
  if (chosen.w < needed * 0.9 && sorted.some((c) => c.w > chosen.w)) return [{ kind: "blurry", label, chosen: chosen.w, best: best.w, needed: Math.round(needed), sizes: src?.sizes || img.sizes }];
  return [];
});

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
let problems = 0, checked = 0, warned = 0;
for (const [w, h, dpr] of SIZES) for (const p of PAGES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  await page.goto(base + p, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += Math.round(h * 0.8)) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(250); }
  await page.waitForTimeout(800);
  // The Mods mega menu (desktop, >= 768 px) is fully clipped while closed, so its lazy card images only load once it
  // opens: open it (the same class nav.ts sets) so those slots are measured too.
  if (w >= 768 && await page.$("[data-mods-mega]")) {
    await page.evaluate(() => { scrollTo(0, 0); document.documentElement.classList.add("mods-open"); });
    await page.waitForTimeout(1800);
  }
  const res = await page.evaluate(probe);
  checked += await page.evaluate(() => [...document.querySelectorAll("img")].filter((i) => i.complete && i.currentSrc && (i.srcset || i.parentElement?.tagName === "PICTURE")).length);
  for (const r of res) { if (r.kind === "blurry") { warned++; console.log(`WARN  ${r.kind.padEnd(9)} ${w}x${h}@${dpr} ${p} ${r.label}: fetched ${r.chosen} w, needs ${r.needed} (sizes="${r.sizes}")`); continue; } problems++; console.log(`FAIL  ${r.kind.padEnd(9)} ${w}x${h}@${dpr} ${p} ${r.label}: fetched ${r.chosen} w, needs ${r.needed} -> ${r.best} w file (sizes="${r.sizes}")`); }
  await ctx.close();
}
await browser.close();
console.log(problems ? `FAIL  img-sizes: ${problems} images fetch the wrong file size (${checked} checked)` : `PASS  img-sizes: ${checked} responsive images on ${PAGES.length} pages x ${SIZES.length} sizes, none oversized; ${warned} blurry warnings (cover-cropped, owner decision)`);
process.exit(problems ? 1 : 0);
