import { emit, finePointer, lenis, on, reducedMotion, ScrollTrigger, state } from "../core/runtime";

const root = document.documentElement;
// Snap beats on home; free scrolling starts at FREE_FROM (the rebuild did this from its community section).
// The mods grid (#projects) is there only with two or more mods; otherwise the devlog section takes its place.
const FREE_FROM = document.querySelector("#projects") ? "#projects" : "#devlog";
const SECTIONS = ["#statement", "#featured", FREE_FROM];
const footerEl = () => document.querySelector<HTMLElement>(".footer-wrap, footer");
const topOf = (el: Element | null) => (el ? el.getBoundingClientRect().top + scrollY : null);
const maxScroll = () => root.scrollHeight - innerHeight;
const ease = (x: number) => 1 - Math.pow(1 - x, 3);

function beats() {
  const max = maxScroll();
  const ys = [0];
  SECTIONS.forEach((s) => {
    const t = topOf(document.querySelector(s));
    if (t != null) ys.push(Math.max(0, Math.min(t, max)));
  });
  return [...new Set(ys)].sort((a, b) => a - b);
}

const onScreen = (v: HTMLVideoElement) => {
  const r = v.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight;
};

let animating = false, aimY: number | null = null, lastStep = 0;

export function glideTo(target: number) {
  const dist = Math.abs(target - scrollY);
  if (dist < 2) return;
  const duration = Math.max(0.75, Math.min(1.5, dist / 1440));
  // Decoding video during a glide is what causes dropped frames, so playing clips sit it out.
  const heavy = [...document.querySelectorAll<HTMLVideoElement>("#statement video")].filter((v) => !v.paused);
  const parked: HTMLVideoElement[] = [];
  const park = () => {
    heavy.splice(0, 3).forEach((v) => { v.pause(); parked.push(v); });
    if (heavy.length) requestAnimationFrame(park);
  };
  park();
  animating = true;
  aimY = target;
  state.snapping = true;
  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    animating = false;
    aimY = null;
    state.snapping = false;
    parked.forEach((v) => {
      const layer = v.parentElement;
      const shown = !layer || parseFloat(getComputedStyle(layer).opacity) > 0.05;
      if (shown && onScreen(v)) v.play().catch(() => {});
    });
  };
  lenis.scrollTo(target, { duration, easing: ease, lock: true, force: false, onComplete: () => setTimeout(clear, 50) });
  setTimeout(clear, duration * 1000 + 380);
}

function step(dir: 1 | -1, list: number[]) {
  const from = animating && aimY != null ? aimY : scrollY;
  const target = dir > 0 ? list.find((b) => b > from + 4) : [...list].reverse().find((b) => b < from - 4);
  if (target != null) glideTo(target);
}

function gate(dir: 1 | -1) {
  const now = Date.now();
  if (animating) { lastStep = now; return; }
  if (now - lastStep < 220) return;
  lastStep = now;
  step(dir, beats());
}

function initSnap() {
  if (reducedMotion() || !finePointer()) return;

  addEventListener("wheel", (e) => {
    if (lenis.isStopped || root.classList.contains("mods-open")) return;
    const down = e.deltaY > 0;
    const cTop = topOf(document.querySelector(FREE_FROM));
    if (cTop != null && (down ? scrollY >= cTop - 6 : scrollY > cTop + 6)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    gate(down ? 1 : -1);
  }, { passive: false, capture: true });

  addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || lenis.isStopped) return;
    // Space must keep activating focused controls, and arrows must keep working inside widgets.
    if (e.key === " " && t.closest("a, button, summary, [role=button], [role=link], [role=tab]")) return;
    if (t.closest("[role=tablist], [role=listbox], [role=menu], [role=slider]")) return;
    let dir: 1 | -1 | 0 = 0;
    if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) dir = 1;
    else if (e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) dir = -1;
    else if (e.key === "Home") { e.preventDefault(); glideTo(0); return; }
    else if (e.key === "End") { e.preventDefault(); glideTo(maxScroll()); return; }
    if (!dir) return;
    e.preventDefault();
    if (Date.now() - lastStep < 240) return;
    lastStep = Date.now();
    const list = beats();
    const foot = topOf(footerEl());
    if (foot != null) list.push(foot);
    step(dir, list.sort((a, b) => a - b));
  });
}

function initGlideEvents() {
  on("glide", (target) => {
    const y = typeof target === "number" ? target : topOf(document.querySelector(String(target)));
    if (y != null) glideTo(y);
  });
}

function initHashLinks() {
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!a || a.pathname !== location.pathname || a.hash.length < 2) return;
    // Filter links (devlog chips) change what is shown, not where you are: never jump for them.
    if (a.closest("[data-hash-filter]")) return;
    const hash = a.hash;
    const target = document.querySelector<HTMLElement>(hash);
    if (!target) return;
    e.preventDefault();
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const y = target.getBoundingClientRect().top + scrollY - margin;
    // In-page links on text pages (guide "On this page", etc.) glide there (owner, 2026-11-10: they jumped instantly).
    // Home keeps the rebuild's instant jump: gliding through its pinned, scrubbed sections would replay their animations.
    // Reduced motion: instant everywhere. The URL hash is set without a new history entry, so the link is shareable
    // and Back still leaves the page; focus moves to the target for keyboard and screen-reader users.
    const glide = !reducedMotion() && !document.querySelector("[data-art-block]");
    const land = () => {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    };
    history.replaceState(history.state, "", hash);
    if (glide) lenis.scrollTo(y, { duration: 1.1, easing: (t: number) => 1 - Math.pow(1 - t, 3), force: true, onComplete: land });
    else { lenis.scrollTo(y, { immediate: true, force: true }); land(); }
    if (y > innerHeight * 0.5) emit("logo-end");
    emit("anchor", hash);
  }, true);
}

function initProgress() {
  const present = SECTIONS.filter((s) => document.querySelector(s));
  if (!present.length) return;
  const bar = document.createElement("div");
  bar.className = "progress is-hero";
  bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = '<span class="progress__track"><i class="progress__fill"></i></span>';
  document.body.append(bar);
  const n = present.length + 1;
  let cur = 0, goal = 0, raf = 0, bounds: number[] = [];

  const measure = () => {
    const max = Math.max(0, maxScroll());
    bounds = [0];
    present.forEach((s) => {
      const t = topOf(document.querySelector(s)) ?? max;
      bounds.push(Math.min(Math.max(t, bounds[bounds.length - 1]), max));
    });
    const foot = topOf(footerEl());
    const end = foot != null ? foot - innerHeight * 0.5 : max;
    bounds.push(Math.min(Math.max(end, bounds[bounds.length - 1]), max));
  };
  const glide = () => {
    cur += (goal - cur) * 0.2;
    if (Math.abs(goal - cur) < 0.0005) cur = goal;
    bar.style.setProperty("--p", cur.toFixed(4));
    raf = cur === goal ? 0 : requestAnimationFrame(glide);
  };
  const paint = () => {
    if (root.style.overflow === "hidden" || !bounds.length) return;
    const y = scrollY + 1;
    let done = 0;
    for (let i = 0; i < n; i++) {
      const a = bounds[i], b = bounds[i + 1];
      done += Math.max(0, Math.min(1, b > a ? (y - a) / (b - a) : y >= b ? 1 : 0));
    }
    goal = done / n;
    raf ||= requestAnimationFrame(glide);
    bar.classList.toggle("is-hero", y < bounds[1] * 0.6);
    bar.classList.toggle("is-end", done >= n);
  };
  const refresh = () => { measure(); paint(); };
  refresh();
  let t = 0;
  addEventListener("scroll", paint, { passive: true });
  lenis.on("scroll", paint);
  addEventListener("resize", () => { clearTimeout(t); t = window.setTimeout(refresh, 240); });
  addEventListener("load", refresh);
  ScrollTrigger.addEventListener("refresh", refresh);
}

function initArrow() {
  const a = document.createElement("div");
  a.className = "scroll-arrow";
  a.setAttribute("aria-hidden", "true");
  a.innerHTML = '<div class="scroll-arrow__inner"><svg viewBox="0 0 32 15" fill="none"><path d="M3 4l13 8 13-8" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
  document.body.append(a);
  const fade = () => {
    const o = Math.max(0, Math.min(1, 1 - scrollY / (innerHeight * 0.35)));
    a.style.opacity = String(o);
    a.style.visibility = o <= 0.01 ? "hidden" : "visible";
  };
  fade();
  addEventListener("scroll", fade, { passive: true });
  lenis.on("scroll", fade);
}

export function init() {
  initGlideEvents();
  initHashLinks();
  // Section snap, the progress bar and a visible arrow exist only on home in the reference.
  if (document.body.classList.contains("page-home")) {
    initSnap();
    initProgress();
    initArrow();
  }
  let t = 0;
  addEventListener("resize", () => { clearTimeout(t); t = window.setTimeout(() => ScrollTrigger.refresh(), 250); });
}
