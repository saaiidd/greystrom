import { emit, gsap, isMobile, lenis, reducedMotion, ScrollTrigger, SplitText, state } from "../core/runtime";

type Beat = HTMLElement & { words?: HTMLElement[] };

function whenSettled(fn: () => void) {
  if (!state.snapping) return fn();
  let done = false;
  const run = () => { if (!done) { done = true; clearInterval(poll); fn(); } };
  const poll = setInterval(() => { if (!state.snapping) run(); }, 40);
  setTimeout(run, 1500);
}

function attachWhenNear(videos: HTMLVideoElement[]) {
  const io = new IntersectionObserver((entries, observer) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const v = e.target as HTMLVideoElement;
    observer.unobserve(v);
    v.src = v.dataset.src!;
    v.preload = "auto";
  }), { rootMargin: "35% 0px" });
  videos.forEach((v) => io.observe(v));
}

function onScreen(v: HTMLElement, section: HTMLElement) {
  const inView = (r: DOMRect) => r.bottom > 2 && r.top < innerHeight - 2;
  return inView(v.getBoundingClientRect()) && inView(section.getBoundingClientRect());
}

function manageTiles(videos: HTMLVideoElement[], section: HTMLElement) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target as HTMLVideoElement;
    whenSettled(() => {
      if (e.isIntersecting && onScreen(v, section)) v.play().catch(() => {});
      else v.pause();
    });
  }), { rootMargin: "-2px 0px" });
  videos.forEach((v) => io.observe(v));
}

function buildTimeline(section: HTMLElement) {
  const block = section.querySelector<HTMLElement>("[data-art-block]")!;
  const main = section.querySelector<HTMLElement>("[data-art-main]")!;
  const layers = [...main.querySelectorAll<HTMLElement>(".art__layer")];
  const tiles = [...section.querySelectorAll<HTMLElement>("[data-art-tile]")];
  const tileVideos = tiles.map((t) => t.querySelector("video")).filter((v): v is HTMLVideoElement => !!v);
  const beats = [...section.querySelectorAll<Beat>("[data-art-text]")];
  const reduced = reducedMotion();
  const mobile = isMobile();

  gsap.set(block, { scale: 1, transformOrigin: "50% 50%" });
  gsap.set(layers, { opacity: 0 });
  gsap.set(layers[0], { opacity: 1 });

  const restartClip = (layer: HTMLElement) => {
    if (reduced) return;
    const clip = layer.querySelector("video");
    layers.forEach((l) => { if (l !== layer) l.querySelector("video")?.pause(); });
    if (!clip) return;
    clip.currentTime = 0;
    clip.play().catch(() => {});
  };

  beats.forEach((beat) => {
    const split = new SplitText(beat, { type: "words", wordsClass: "art__word", aria: "none" });
    split.words.forEach((word) => {
      const mask = Object.assign(document.createElement("span"), { className: "art__mask" });
      word.replaceWith(mask);
      mask.append(word);
    });
    beat.words = split.words as HTMLElement[];
    gsap.set(beat.words, { yPercent: 20, opacity: 0 });
  });

  const tl = gsap.timeline({
    paused: true,
    onComplete() {
      if (reduced) return;
      const r = section.getBoundingClientRect();
      if (r.top > 5 || r.bottom <= innerHeight * 0.6) return;
            emit("glide", "#featured");
    },
  });

  tl.call(() => restartClip(layers[0]), undefined, 0);

  beats.forEach((beat, i) => {
    const wordIn = reduced
      ? { yPercent: 0, opacity: 1, duration: 0.4, ease: "none" }
      : { yPercent: 0, opacity: 1, filter: "blur(0px)", scale: 1, duration: 1.15, ease: "power2.out", stagger: { each: 0.022, ease: "power2.out" } };
    const wordFrom = reduced ? { yPercent: 0, opacity: 0 } : { yPercent: 20, opacity: 0, filter: "blur(13px)", scale: 1.03 };
    tl.fromTo(beat.words!, wordFrom, wordIn, i === 0 ? 0.8 : ">");

    if (i > 0) {
      if (layers[i]) tl.to(layers[i], { opacity: 1, duration: reduced ? 0.01 : 0.58, ease: "power2.out", onStart: () => restartClip(layers[i]) }, "<");
      tl.to(main, { opacity: 1, duration: 0.7, ease: "power2.out" }, "<");
    }

    const wordOut = reduced
      ? { opacity: 0, duration: 0.4, ease: "none" }
      : { yPercent: -12, opacity: 0, filter: "blur(11px)", scale: 1.03, duration: 0.6, ease: "power1.in", stagger: { each: 0.016 } };
    tl.to(beat.words!, wordOut, "+=0.95");

    if (i < beats.length - 1 && !reduced) tl.to(main, { opacity: 0.62, duration: 0.55, ease: "power1.in" }, "<");
  });

  if (mobile || reduced) {
    tl.to({}, { duration: 0.6 });
  } else {
    tl.to(block, { scale: 0.5, duration: 1.1, ease: "power2.inOut" }, "+=0.25");
    tl.to([...tiles, main], { clipPath: "inset(1.6rem)", duration: 1.1, ease: "power2.inOut" }, "<");
  }

  const kick = () => {
    if (reduced) return;
    const playAll = () => tileVideos.forEach((v) => { if (onScreen(v, section)) v.play().catch(() => {}); });
    whenSettled(() => { playAll(); setTimeout(playAll, 260); setTimeout(playAll, 750); });
  };
  const start = () => { tl.restart(); kick(); };

  ScrollTrigger.create({
    trigger: section,
    start: "top 70%",
    end: "bottom top",
    onEnter: start,
    onEnterBack: start,
    onLeaveBack: () => whenSettled(() => tl.pause(0)),
  });

  // A jump can skip past the trigger's start, which leaves the sequence unstarted on screen.
  let wait = 0;
  const watchdog = () => {
    clearTimeout(wait);
    wait = window.setTimeout(() => {
      const r = section.getBoundingClientRect();
      if (Math.abs(r.top) < innerHeight * 0.5 && r.bottom > innerHeight * 0.5 && tl.paused() && tl.progress() < 0.05) start();
    }, 350);
  };
  addEventListener("scroll", watchdog, { passive: true });
  lenis?.on("scroll", watchdog);
}

export function init() {
  const section = document.querySelector<HTMLElement>("#statement");
  if (!section) return;
  const tileVideos = [...section.querySelectorAll<HTMLVideoElement>("[data-art-tile] video")];
  attachWhenNear([...section.querySelectorAll<HTMLVideoElement>("video")]);
  if (!reducedMotion()) manageTiles(tileVideos, section);
  Promise.all([document.fonts.load("1em \"Greystrom Pixel\""), document.fonts.ready]).then(() => buildTimeline(section));
}
