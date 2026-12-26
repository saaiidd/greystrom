import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

export { gsap, ScrollTrigger, SplitText };

export const state = { snapping: false, revealed: false, modsOpen: false };

export const isMobile = () => matchMedia("(max-width:767px)").matches;
export const finePointer = () => matchMedia("(hover:hover) and (pointer:fine)").matches;
export const reducedMotion = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

export let lenis: Lenis;

export function initScroll() {
  lenis = new Lenis({ lerp: 0.16, wheelMultiplier: 0.82, smoothWheel: true, gestureOrientation: "vertical", syncTouch: false });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.on("scroll", ScrollTrigger.update);
}

type Handler = (detail?: unknown) => void;
const handlers = new Map<string, Set<Handler>>();
const fired = new Map<string, unknown>();

export function on(name: string, fn: Handler) {
  if (!handlers.has(name)) handlers.set(name, new Set());
  handlers.get(name)!.add(fn);
  return () => handlers.get(name)!.delete(fn);
}

// Calls back at once if the event already fired, so init order can't lose a one-shot event.
export function once(name: string, fn: Handler) {
  if (fired.has(name)) return fn(fired.get(name));
  const off = on(name, (d) => { off(); fn(d); });
}

export function emit(name: string, detail?: unknown) {
  fired.set(name, detail);
  handlers.get(name)?.forEach((fn) => fn(detail));
}

let locks = 0;
export function lockScroll() {
  if (locks++ === 0) { lenis?.stop(); document.documentElement.style.overflow = "hidden"; }
}
export function unlockScroll() {
  if (--locks <= 0) { locks = 0; document.documentElement.style.overflow = ""; lenis?.start(); }
}
