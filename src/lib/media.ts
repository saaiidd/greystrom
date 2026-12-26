import type { Img } from "../data/types";

/** srcset strings for an owner image exported as <name>-<w>.avif / .webp next to its src. */
export function variantSet(img: Img) {
  if (!img.variants?.length) return undefined;
  const base = img.src.replace(/\.(avif|webp|jpe?g|png)$/i, "");
  const list = (ext: string) => img.variants!.map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");
  return { avif: list("avif"), webp: list("webp") };
}

/** `sizes` for the card images (2026-11-12, Lighthouse: a 1280 px file in a 250 px card). Measured rendered widths
 *  (.audit/perf-2026-11-11/card-widths.mjs), not derived from rem: the root font size is fluid (13.33 px on desktop,
 *  15-18 px on phones), and `sizes` evaluates rem at 16 px, so only px and vw are used here.
 *  "auto" first: browsers that support it (Chrome/Edge, Firefox 150+) use the laid-out width of the lazy image; the
 *  rest skip it and use the measured fallback. Both slots are lazy, which "auto" requires.
 *  - Menu card (.mega-card__img): 250 px from 992 px windows, at most 384 px at 768-991; not shown below 768.
 *  - Mod card (.mcard__img): one third of the window minus 31 px on desktop (502 px cap from 1600 px), 100vw - 47 px
 *    at 768-991, 100vw - 30 px on phones (measured 329-731 px, within 6 px). */
export const MEGA_CARD_SIZES = "auto, (min-width: 992px) 250px, 384px";
export const MOD_CARD_SIZES =
  "auto, (min-width: 1600px) 502px, (min-width: 992px) calc(33.34vw - 31px), (min-width: 768px) calc(100vw - 47px), calc(100vw - 30px)";
/** Mod-page feature image (.mfeat__media, the wider 1.15fr column; the flipped rows are narrower, so this never
 *  under-serves): 100vw - 30 px on phones, 100vw - 80 px at 768-990, then 50.8vw - 42 px (measured 461 px at 991,
 *  689 px at 1440) up to 770 px from 1600. */
export const FEATURE_SIZES =
  "auto, (min-width: 1600px) 770px, (min-width: 991px) calc(50.8vw - 42px), (min-width: 768px) calc(100vw - 80px), calc(100vw - 30px)";
/** Flipped feature rows (every second one) put the image in the narrower 1fr column: 401 px at 991, 599 at 1440,
 *  670 px from 1600. Same as FEATURE_SIZES below 991 px, where the rows stack. */
export const FEATURE_SIZES_FLIP =
  "auto, (min-width: 1600px) 670px, (min-width: 991px) calc(44.19vw - 37px), (min-width: 768px) calc(100vw - 80px), calc(100vw - 30px)";
/** Home "Featured" key image (.feat__media). Measured, not read from featured.css (the laid-out width does not follow
 *  those rules alone; .audit/perf-2026-11-11/featkey-widths.mjs): 507-510 px from 1200 to 1600 px windows, 544 at 1920,
 *  725 at 2560; 533-600 px at 768-1199; 100vw - 33 px on phones. Upper envelope, so it never under-serves.
 *  Replaces the hand-written "(min-width:1200px) 48vw, 100vw", which claimed 691 px at 1440 (a 1920 file on 2x). */
export const FEATURED_KEY_SIZES =
  "auto, (min-width: 2000px) 726px, (min-width: 1200px) 544px, (min-width: 768px) 600px, calc(100vw - 30px)";

/** Q10 (owner 2026-11-12: "do it"): `sizes` for cover-cropped full-screen images, measured with
 *  .audit/perf-2026-11-12/cover-boxes.mjs. object-fit: cover draws a 16:9 picture max(box width, box height x 1.78)
 *  wide, so on a tall phone it is far wider than the screen; plain "100vw" fetched files ~2x too small (soft).
 *  - Home slideshow + statement grid: the box is the viewport -> max(100vw, 177.78vh).
 *  - Home Featured background: slightly larger than the viewport (scale effect; 1.05-1.3x) -> max(105vw, 190vh).
 *  - Mod page hero: box is 100vw x max(70vh, ~620 px) -> max(100vw, 124.5vh, 1140px).
 *  Eager / preloaded images can't use "auto", so these are px/vw/vh only; the preload hints use the same values so the
 *  browser never fetches two different files. */
export const COVER_FULL_SIZES = "max(100vw, 177.78vh)";
export const FEATURED_BG_SIZES = "max(105vw, 190vh)";
export const MOD_HERO_SIZES = "max(100vw, 124.5vh, 1140px)";

/** Every exported width of an image (thumbnails + full variants), for slots narrower than the screen whose `sizes`
 *  is measured: the browser can then pick 640 for a 250 px card and still get 1920 on a 2x desktop. */
export function fullSet(img: Img) {
  const widths = [...new Set([...(img.thumbs || []), ...(img.variants || [])])].sort((a, b) => a - b);
  if (!widths.length) return undefined;
  const base = img.src.replace(/\.(avif|webp|jpe?g|png)$/i, "");
  const list = (ext: string) => widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");
  return { avif: list("avif"), webp: list("webp") };
}

/** Gallery-tile srcset: the small thumbnail exports (`thumbs`, from export-shots.mjs --thumbs) plus the smallest full
 *  variant for very dense screens. Falls back to variantSet when an image has no thumbnails. */
export function thumbSet(img: Img) {
  if (!img.thumbs?.length) return variantSet(img);
  const base = img.src.replace(/\.(avif|webp|jpe?g|png)$/i, "");
  const widths = [...img.thumbs, ...(img.variants?.length ? [Math.min(...img.variants)] : [])];
  const list = (ext: string) => widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");
  return { avif: list("avif"), webp: list("webp") };
}

/** An owner screenshot exported by tools/media/export-shots.mjs: /media/<set>/<name>.jpg (1920x1080) + AVIF/WebP
 *  variants, and 640/960 gallery thumbnails (run the tool once more with --thumbs for a new set). */
export function shot(set: string, name: string, alt: string, focus?: string): Img {
  return { src: `/media/${set}/${name}.jpg`, width: 1920, height: 1080, variants: [1280, 1920, 2560], thumbs: [640, 960], alt, ...(focus ? { focus } : {}) };
}
