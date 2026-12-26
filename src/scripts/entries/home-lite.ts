// P3 (2026-11-11): the Home script while the featured mod has no before/after pair. Same boot order as home.ts minus
// the before/after slider (mod-compare): without a pair Home has no [data-cmp], so its init returned at once.
// index.astro picks home.ts again by itself as soon as a pair exists. Keep this list in the same order as home.ts.
import { boot } from "./common";
import { init as hero } from "../features/hero";
import { init as featured } from "../features/featured";
import { init as art } from "../features/art";
import { init as links } from "../features/links";
import { init as footer } from "../features/footer";
import { init as scroll } from "../features/scroll";
import { init as text } from "../features/text";
import { init as slideshow } from "../features/slideshow";

boot([hero, slideshow, featured, art, links, footer, text, scroll]);
