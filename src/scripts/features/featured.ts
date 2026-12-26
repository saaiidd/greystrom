import { gsap, ScrollTrigger, SplitText, isMobile, once, reducedMotion } from "../core/runtime";

const REVEAL_CEILING_MS = 14000;

function afterReveal(fn: () => void) {
  let done = false;
  const run = () => { if (!done) { done = true; fn(); } };
  once("reveal", run);
  setTimeout(run, REVEAL_CEILING_MS);
}

function titleReveal(title: HTMLElement) {
  const text = title.textContent!.trim();
  let split: SplitText | null = null;
  let width = innerWidth;
  let timer = 0;

  const build = () => {
    split?.revert();
    ScrollTrigger.getAll().filter((t) => t.trigger === title).forEach((t) => { t.animation?.kill(); t.kill(); });
    title.textContent = text;
    split = new SplitText(title, { type: "lines", linesClass: "feat-line" });
    gsap.fromTo(split.lines, { clipPath: "inset(-14% -2% 100% -2%)" }, {
      clipPath: "inset(-14% -2% -29% -2%)", duration: 0.9, ease: "power2.out", stagger: 0.11,
      scrollTrigger: { trigger: title, start: "top 90%", invalidateOnRefresh: true, ...(isMobile() ? { once: true } : { toggleActions: "play none none reverse" }) },
    });
    ScrollTrigger.refresh();
  };

  setTimeout(build, 140);
  addEventListener("resize", () => {
    if (innerWidth === width) return;
    width = innerWidth;
    clearTimeout(timer);
    timer = window.setTimeout(build, 220);
  });
}

function typedLine(line: HTMLElement) {
  const full = line.textContent!;
  line.style.minHeight = `${line.offsetHeight}px`;
  line.textContent = "";
  const hidden = Object.assign(document.createElement("span"), { className: "sr-only", textContent: full });
  const typed = document.createElement("span");
  const caret = Object.assign(document.createElement("span"), { className: "feat-caret", textContent: "▋" });
  typed.setAttribute("aria-hidden", "true");
  caret.setAttribute("aria-hidden", "true");
  line.append(hidden, typed, caret);

  let timer = 0;
  const type = () => {
    clearTimeout(timer);
    let i = 0;
    const step = () => {
      typed.textContent = full.slice(0, i);
      if (i < full.length) { i++; timer = window.setTimeout(step, 30 + Math.random() * 40); }
    };
    step();
  };
  new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && type()), { threshold: 0.6 }).observe(line);
}

// One featured mod now (spec 6.1): no carousel or trailer. The background keeps the rebuild's slow zoom.
function zoomBackground() {
  if (reducedMotion()) return;
  const img = document.querySelector<HTMLElement>(".feat-bg__img:not(.pending)");
  img?.animate([{ transform: "scale(1.03)" }, { transform: "scale(1.17)" }], { duration: 11000, easing: "linear", fill: "forwards" });
}

export function init() {
  const root = document.querySelector<HTMLElement>("[data-featured]");
  if (!root) return;
  zoomBackground();

  const title = document.querySelector<HTMLElement>("[data-feat-title]");
  const line = document.querySelector<HTMLElement>("[data-feat-typed]");
  if (reducedMotion()) return;
  afterReveal(() => {
    if (line) typedLine(line);
    if (title) document.fonts.ready.then(() => titleReveal(title));
  });
}
