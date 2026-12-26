import { boot } from "./common";
import { initInner } from "./inner";
import { init as hero } from "../features/mod-hero";
import { init as gallery } from "../features/mod-gallery";
import { init as lightbox } from "../features/mod-lightbox";
import { init as compare } from "../features/mod-compare";
import { init as actions } from "../features/mod-actions";

boot([initInner, hero, gallery, lightbox, compare, actions]);
