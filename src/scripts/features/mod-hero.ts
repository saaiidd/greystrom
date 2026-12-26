import { lenis, reducedMotion } from "../core/runtime";

const DIP_OUT = 2000, REVIVE = 1200, DEFAULT_DIP = 2000, DEFAULT_HOLD = 8000, POLL = 120, FORCE_START = 8000;

function fadeTo(el: HTMLElement, opacity: number, ms: number) {
  el.style.transition = `opacity ${ms / 1000}s ease`;
  el.style.opacity = String(opacity);
}

function jump(el: HTMLElement, opacity: number) {
  el.style.transition = "none";
  el.style.opacity = String(opacity);
  void el.offsetWidth;
}

// Plays the clip to its cut point, dips to black onto the poster, holds, then dips back in and repeats.
function videoCycle(video: HTMLVideoElement, dip: HTMLElement) {
  const cut = Number(video.dataset.cut) || Infinity;
  const dipIn = Number(video.dataset.dipIn) || DEFAULT_DIP;
  const hold = Number(video.dataset.hold) || DEFAULT_HOLD;
  let settled = false, started = false, inView = true, wasOut = false, run = 0;
  let cycle = 0, revive = 0, settle = 0, poll = 0;

  const play = () => {
    video.muted = true;
    video.play().catch(giveUp);
  };

  const hide = () => {
    video.classList.add("is-done");
    jump(video, 0);
    video.pause();
  };

  // A clip that can't play leaves the poster showing.
  const giveUp = () => {
    if (settled) return;
    if (video.error) { settled = true; hide(); return; }
    const before = video.currentTime;
    setTimeout(() => {
      if (settled || (!video.paused && video.currentTime > before)) return;
      settled = true;
      hide();
    }, 400);
  };

  const schedule = () => {
    clearTimeout(cycle);
    cycle = window.setTimeout(replay, hold);
  };

  const finish = () => {
    if (settled) return;
    settled = true;
    const current = run;
    fadeTo(dip, 1, dipIn);
    clearTimeout(settle);
    settle = window.setTimeout(() => {
      if (current !== run) return;
      hide();
      void dip.offsetWidth;
      fadeTo(dip, 0, DIP_OUT);
      schedule();
    }, dipIn);
  };

  const watch = () => {
    if (settled) return;
    if (video.currentTime >= cut) { finish(); return; }
    video.requestVideoFrameCallback?.(watch);
  };

  const restore = () => {
    run++;
    clearTimeout(settle);
    settled = false;
    video.currentTime = 0;
    video.classList.remove("is-done");
    jump(video, 1);
    play();
    watch();
  };

  const replay = () => {
    if (document.hidden || !inView) { schedule(); return; }
    clearTimeout(revive);
    fadeTo(dip, 1, REVIVE);
    revive = window.setTimeout(() => {
      restore();
      void dip.offsetWidth;
      fadeTo(dip, 0, REVIVE);
    }, REVIVE);
  };

  const start = (force: boolean) => {
    if (started || !inView) return;
    if (!force && (lenis.isStopped || document.querySelector("[data-fade].is-active") || video.readyState < 3)) return;
    started = true;
    clearInterval(poll);
    if (video.currentTime > 0.04) video.currentTime = 0;
    play();
    watch();
  };

  const reset = () => {
    run++;
    clearTimeout(settle);
    clearTimeout(cycle);
    clearTimeout(revive);
    settled = false;
    started = false;
    jump(dip, 0);
    video.classList.remove("is-done");
    jump(video, 1);
    video.pause();
    video.currentTime = 0;
  };

  video.addEventListener("ended", finish);
  video.addEventListener("error", giveUp);
  video.addEventListener("timeupdate", () => { if (video.currentTime >= cut) finish(); });
  poll = window.setInterval(() => start(false), POLL);
  setTimeout(() => start(true), FORCE_START);

  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
      inView = false;
      wasOut = true;
      reset();
    } else {
      inView = true;
      if (wasOut) { wasOut = false; reset(); start(true); }
    }
  }).observe(video);
}

// Pulls each line left by its first glyph's side bearing, so the eyebrow and title edges line up.
function opticalAlign() {
  const targets = [...document.querySelectorAll<HTMLElement>("[data-optical]")];
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx || !targets.length) return;
  const fit = () => targets.forEach((el) => {
    const text = el.textContent?.trim();
    if (!text) return;
    const style = getComputedStyle(el);
    el.style.marginLeft = "";
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const bearing = ctx.measureText(text.charAt(0)).actualBoundingBoxLeft;
    if (Math.abs(bearing) > 0.05) el.style.marginLeft = `${bearing.toFixed(2)}px`;
  });
  document.fonts.ready.then(fit);
  let timer = 0;
  addEventListener("resize", () => {
    clearTimeout(timer);
    timer = window.setTimeout(fit, 180);
  });
}

export function init() {
  opticalAlign();
  const video = document.querySelector<HTMLVideoElement>("[data-hero-video]");
  const dip = document.querySelector<HTMLElement>("[data-hero-dip]");
  if (!video || !dip) return;
  if (reducedMotion()) { video.remove(); return; }
  videoCycle(video, dip);
}
