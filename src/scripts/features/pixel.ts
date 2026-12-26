import { gsap, reducedMotion } from "../core/runtime";

// Pixel details (spec 3.4):
// - [data-decode] headings "decrypt" in with ScrambleText when they scroll into view (once).
// - [data-pixel-in] icons and badges reveal with a stepped wipe (CSS .is-in). Never used on screenshots.
// Reduced motion: both show their final state at once.
const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%@/";

function decode() {
  const els = [...document.querySelectorAll<HTMLElement>("[data-decode]")];
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const el = e.target as HTMLElement;
    const text = el.textContent!.trim();
    // Keep the box size while the text is scrambled, so nothing below it moves.
    el.style.minHeight = `${el.offsetHeight}px`;
    // ScrambleText also scrambles the spaces, which turned a heading into one long word: it wrapped onto more lines
    // (content below moved) or ran past the screen edge (and was shrunk to fit). The pixel font is monospaced, so
    // putting the spaces back after every frame makes each frame wrap exactly like the final text (Edge review round 2).
    const keepSpaces = () => {
      const t = el.textContent || "";
      if (t.length !== text.length) return;
      let out = "";
      for (let i = 0; i < t.length; i++) out += text[i] === " " ? " " : t[i];
      if (out !== t) el.textContent = out;
    };
    gsap.to(el, { duration: Math.min(1.2, 0.35 + text.length * 0.02), scrambleText: { text, chars: CHARS, speed: 0.8, revealDelay: 0.15 }, onUpdate: keepSpaces, onComplete: () => { el.style.minHeight = ""; } });
  }), { rootMargin: "0px 0px -12% 0px" });
  els.forEach((el) => io.observe(el));
}

function pixelIn() {
  const els = [...document.querySelectorAll<HTMLElement>("[data-pixel-in]")];
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    (e.target as HTMLElement).classList.add("is-in");
  }), { rootMargin: "0px 0px -6% 0px" });
  els.forEach((el) => io.observe(el));
}

export function init() {
  if (reducedMotion()) {
    document.querySelectorAll("[data-pixel-in]").forEach((el) => el.classList.add("is-in"));
    return;
  }
  decode();
  pixelIn();
}
