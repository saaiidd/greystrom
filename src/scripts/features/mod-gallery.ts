import { gsap, ScrollTrigger, reducedMotion } from "../core/runtime";

const START_DELAY = 140, FAILSAFE = 2500, SAME_ROW = 4;

// Batches arrive in DOM order; a staggered row has to run left to right, top to bottom.
const readingOrder = (tiles: Element[]) => [...tiles].sort((a, b) => {
  const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  return Math.abs(ra.top - rb.top) > SAME_ROW ? ra.top - rb.top : ra.left - rb.left;
});

function reveal(tiles: HTMLElement[]) {
  gsap.set(tiles, { opacity: 0, y: 16 });
  ScrollTrigger.batch(tiles, {
    start: "top 99%",
    onEnter: (batch) => {
      const ordered = readingOrder(batch);
      gsap.to(ordered, { opacity: 1, y: 0, duration: 0.95, ease: "power1.out", stagger: { each: 0.09 }, overwrite: true, onComplete: () => { gsap.set(ordered, { clearProps: "transform" }); } });
    },
    onLeaveBack: (batch) => {
      gsap.to(readingOrder(batch), { opacity: 0, y: 16, duration: 0.45, ease: "power1.in", stagger: { each: 0.04, from: "end" }, overwrite: true });
    },
  });
  ScrollTrigger.refresh();
  // A trigger that never fired must not leave a visible tile blank.
  setTimeout(() => tiles.forEach((tile) => {
    const r = tile.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0 && parseFloat(getComputedStyle(tile).opacity) < 0.05) gsap.set(tile, { opacity: 1, y: 0, clearProps: "transform" });
  }), FAILSAFE);
}

export function init() {
  if (reducedMotion()) return;
  const tiles = [...document.querySelectorAll<HTMLElement>("[data-tile]")];
  if (!tiles.length) return;
  const run = () => setTimeout(() => reveal(tiles), START_DELAY);
  if (document.readyState === "complete") run();
  else addEventListener("load", run, { once: true });
}
