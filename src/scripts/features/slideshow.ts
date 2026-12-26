import { reducedMotion } from "../core/runtime";

// Home hero slideshow (spec 6.1): ~7 s per slide with a slow pan; slides change with a pixel dissolve.
// Only the MASK is pixelated (blocks of a 16x9 grid switch on in random order); the image is never pixelated.
// Reduced motion: the first image, static. With no slides (owner assets pending) this does nothing.
const COLS = 16, ROWS = 9, DISSOLVE_MS = 900;

function maskFrame(order: number[], lit: number) {
  const c = document.createElement("canvas");
  c.width = COLS; c.height = ROWS;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  for (let i = 0; i < lit; i++) { const k = order[i]; g.fillRect(k % COLS, Math.floor(k / COLS), 1, 1); }
  return `url(${c.toDataURL()})`;
}

function shuffle(n: number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function init() {
  const root = document.querySelector<HTMLElement>("[data-slides]");
  if (!root) return;
  const slides = [...root.querySelectorAll<HTMLElement>("[data-slide]")];
  if (slides.length < 2 || reducedMotion()) return;
  const ms = Number(root.closest<HTMLElement>("[data-slide-ms]")?.dataset.slideMs) || 7000;
  let index = 0, visible = true, timer = 0;

  const pan = (s: HTMLElement) => {
    const img = s.querySelector("img")!;
    img.getAnimations().forEach((a) => a.cancel());
    const dir = Math.random() < 0.5 ? -1 : 1;
    img.animate([{ transform: `scale(1.06) translateX(${-dir * 1.2}%)` }, { transform: `scale(1.12) translateX(${dir * 1.2}%)` }], { duration: ms + DISSOLVE_MS, easing: "linear", fill: "forwards" });
  };

  const dissolve = (next: HTMLElement, done: () => void) => {
    const order = shuffle(COLS * ROWS);
    const t0 = performance.now();
    next.classList.add("is-in");
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / DISSOLVE_MS);
      const m = maskFrame(order, Math.round(p * order.length));
      next.style.maskImage = m;
      next.style.webkitMaskImage = m;
      if (p < 1) requestAnimationFrame(step);
      else { next.style.maskImage = ""; next.style.webkitMaskImage = ""; done(); }
    };
    requestAnimationFrame(step);
  };

  const go = () => {
    const cur = slides[index];
    const nextIndex = (index + 1) % slides.length;
    const next = slides[nextIndex];
    const img = next.querySelector("img")!;
    if (img.loading === "lazy") img.loading = "eager";
    pan(next);
    dissolve(next, () => {
      cur.classList.remove("is-on");
      next.classList.remove("is-in");
      next.classList.add("is-on");
      index = nextIndex;
      schedule();
    });
  };

  const schedule = () => { clearTimeout(timer); if (visible) timer = window.setTimeout(go, ms); };

  pan(slides[0]);
  schedule();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }, { threshold: 0.2 }).observe(root);
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; schedule(); });
}
