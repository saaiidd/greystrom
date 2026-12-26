// Export owner screenshots for the web, the same way as the hero images:
//   <name>.jpg (1920 wide, the <img> fallback and the lightbox image) + <name>-<w>.avif / .webp at 1280 / 1920 / 2560.
// Sources are the untouched originals in assets-src/<set>/. Nothing is tinted, filtered or cropped.
// usage: node tools/media/export-shots.mjs <set> [name ...]     (e.g. node tools/media/export-shots.mjs ngt)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const sharp = createRequire(import.meta.url)("sharp");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const set = process.argv[2];
if (!set) { console.error("usage: export-shots.mjs <set> [name ...]"); process.exit(1); }
const srcDir = path.join(root, "assets-src", set);
const outDir = path.join(root, "public", "media", set);
fs.mkdirSync(outDir, { recursive: true });
// --thumbs (Edge review round 2): only the gallery-tile sizes, 640 and 960 wide (a tile is ~330-720 px on screen,
// 1x-2x), written next to the others; the full-size exports are left untouched.
const THUMBS = process.argv.includes("--thumbs");
const only = process.argv.slice(3).filter((a) => !a.startsWith("--"));
const files = fs.readdirSync(srcDir).filter((f) => /\.(jpe?g|png)$/i.test(f) && (!only.length || only.includes(f.replace(/\.[^.]+$/, ""))));
const WIDTHS = THUMBS ? [640, 960] : [1280, 1920, 2560];
for (const f of files) {
  const srcName = f.replace(/\.[^.]+$/, "");
  // key/hero images are exported separately (they also have an -og.jpg). Their card thumbnails (2026-11-12: menu and
  // mod cards are 250-502 px wide) come from here with --thumbs, named like the web file: <set>-hero.jpg -> hero-640.
  if (/hero/.test(srcName) && !THUMBS) continue;
  const name = /hero/.test(srcName) ? "hero" : srcName;
  const src = path.join(srcDir, f);
  const meta = await sharp(src).metadata();
  const sizes = [];
  for (const w of WIDTHS) {
    if (w > meta.width) continue;
    const a = path.join(outDir, `${name}-${w}.avif`), b = path.join(outDir, `${name}-${w}.webp`);
    await sharp(src).resize({ width: w }).avif({ quality: 50, effort: 5 }).toFile(a);
    await sharp(src).resize({ width: w }).webp({ quality: 74 }).toFile(b);
    sizes.push(`${w}: ${(fs.statSync(a).size / 1024).toFixed(0)}/${(fs.statSync(b).size / 1024).toFixed(0)} KB`);
  }
  if (THUMBS) { console.log(`${name}: thumbs ${sizes.join(", ")}`); continue; }
  const jpg = path.join(outDir, `${name}.jpg`);
  await sharp(src).resize({ width: Math.min(1920, meta.width) }).jpeg({ quality: 80, mozjpeg: true }).toFile(jpg);
  const h = Math.round(Math.min(1920, meta.width) * meta.height / meta.width);
  console.log(`${name}: source ${meta.width}x${meta.height} -> jpg 1920x${h} ${(fs.statSync(jpg).size / 1024).toFixed(0)} KB | avif/webp ${sizes.join(", ")}`);
}
