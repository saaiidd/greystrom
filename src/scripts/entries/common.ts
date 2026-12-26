import { initScroll, emit } from "../core/runtime";
import { init as loader } from "../features/loader";
import { init as nav } from "../features/nav";
import { init as cursor } from "../features/cursor";
import { init as pixel } from "../features/pixel";
import { init as pixelsnap } from "../features/pixelsnap";

// Lenis exists before any feature runs, so features never have to wait for it.
export function boot(features: Array<() => void>) {
  initScroll();
  [nav, ...features, pixel, pixelsnap, cursor, loader].forEach((f) => f());
  emit("ready");
}
