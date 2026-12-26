import { boot } from "./common";
import { init as hero } from "../features/hero";
import { init as featured } from "../features/featured";
import { init as art } from "../features/art";
import { init as links } from "../features/links";
import { init as footer } from "../features/footer";
import { init as scroll } from "../features/scroll";
import { init as text } from "../features/text";
import { init as slideshow } from "../features/slideshow";
import { init as compare } from "../features/mod-compare";

boot([hero, slideshow, featured, art, compare, links, footer, text, scroll]);
