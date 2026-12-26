import { gsap, ScrollTrigger, SplitText, isMobile, reducedMotion } from "../core/runtime";

/* Hooks any section can use:
   data-word-rise     words rise from a mask when scrolled to; add data-hero-element to run on load
   data-line-reveal   lines wipe in with clip-path; combine with data-word-rise for the heading sequence
   data-scrub-words   word opacity follows scroll
   data-scramble-hover  scrambles on hover; the value is optional replacement text */

function wordRise() {
  gsap.utils.toArray<HTMLElement>("[data-word-rise]").forEach((el) => {
    const hero = el.hasAttribute("data-hero-element");
    const split = new SplitText(el, { type: "words", wordsClass: "word-inner" });
    split.words.forEach((word) => {
      const mask = document.createElement("span");
      mask.className = "word-mask";
      word.replaceWith(mask);
      mask.append(word);
    });
    if (hero) gsap.set(el, { visibility: "visible" });
    gsap.fromTo(split.words, { yPercent: 150 }, {
      yPercent: 0, duration: 0.6, stagger: 0.04, ease: "power2.out",
      onComplete: () => split.revert(),
      scrollTrigger: hero ? undefined : { trigger: el, start: "top 85%", toggleActions: "play none none none" },
    });
  });
}

function lineReveal() {
  const targets = gsap.utils.toArray<HTMLElement>("[data-line-reveal]");
  if (!targets.length) return;
  const original = new Map(targets.map((el) => [el, el.textContent!.trim()]));
  const splits = new Map<HTMLElement, SplitText>();

  const buildOne = (el: HTMLElement) => {
    ScrollTrigger.getAll().forEach((t) => { if (t.trigger === el) { t.animation?.kill(); t.kill(false); } });
    splits.get(el)?.revert();
    gsap.killTweensOf(el.querySelectorAll(".word-inner"));
    el.textContent = original.get(el)!;
    gsap.set(el, { visibility: "visible" });
    const split = new SplitText(el, { type: "lines", linesClass: "line-reveal__line" });
    splits.set(el, split);
    if (!split.lines.length) return;
    const st: ScrollTrigger.Vars = { trigger: el, start: "top 90%", invalidateOnRefresh: true };
    if (isMobile()) st.once = true;
    else st.toggleActions = "play none none reverse";
    gsap.fromTo(split.lines, { clipPath: "inset(-14% -2% 100% -2%)" }, {
      clipPath: "inset(-14% -2% -29% -2%)", duration: 0.9, ease: "power2.out", stagger: 0.11, immediateRender: true, scrollTrigger: st,
    });
  };
  const build = () => { targets.forEach(buildOne); ScrollTrigger.refresh(); };
  afterLoad(() => setTimeout(build, 140));

  let t = 0, lastW = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    clearTimeout(t);
    t = window.setTimeout(build, 220);
  });
}

function scrubWords() {
  afterLoad(() => setTimeout(() => {
    gsap.utils.toArray<HTMLElement>("[data-scrub-words]").forEach((el) => {
      if (el.getBoundingClientRect().top + scrollY < innerHeight * 0.9) return;
      // Below the fold the scrub replaces any word rise the element also carries.
      let words = gsap.utils.toArray<HTMLElement>(el.querySelectorAll(".word-inner"));
      if (words.length) {
        ScrollTrigger.getAll().forEach((t) => { if (t.trigger === el) { t.animation?.kill(); t.kill(false); } });
        gsap.killTweensOf(words);
        gsap.set(words, { yPercent: 0, clearProps: "transform" });
      } else words = new SplitText(el, { type: "words", wordsClass: "word-inner" }).words as HTMLElement[];
      gsap.set(el, { visibility: "visible" });
      gsap.fromTo(words, { opacity: 0.16 }, {
        opacity: 1, ease: "none", duration: 0.5, stagger: { each: 0.09 },
        scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 45%", scrub: 0.4 },
      });
    });
    ScrollTrigger.refresh();
  }, 120));
}

function scrambleHover() {
  gsap.utils.toArray<HTMLElement>("[data-scramble-hover]").forEach((el) => {
    const text = el.textContent!;
    const hover = el.getAttribute("data-scramble-hover") || text;
    el.addEventListener("mouseenter", () => gsap.to(el, { duration: 1, scrambleText: { text: hover, chars: "upperCase", revealDelay: 0.1, speed: 0.5 } }));
    el.addEventListener("mouseleave", () => gsap.to(el, { duration: 0.6, scrambleText: { text, chars: "upperCase", speed: 1 } }));
  });
}

// SplitText measures lines, so it has to wait for the real fonts.
function afterLoad(fn: () => void) {
  const go = () => document.fonts.ready.then(fn);
  if (document.readyState === "complete") go();
  else addEventListener("load", go, { once: true });
}

export function init() {
  if (reducedMotion()) return;
  document.fonts.ready.then(wordRise);
  lineReveal();
  scrubWords();
  scrambleHover();
}
