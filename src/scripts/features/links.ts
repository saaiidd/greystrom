import { gsap, ScrollTrigger, lenis, reducedMotion } from "../core/runtime";

const MAX_DIST = 2.5;
const LOCK_MS = 360;
const CHROMA = 9;
const DIRS = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]];
const mix = (t: number, a: number, b: number) => a + (b - a) * t;
const scaleAt = (i: number, at: number) => mix(Math.min(Math.abs(i - at), MAX_DIST) / MAX_DIST, 1, 0.62);

function carousel(wall: HTMLElement) {
  const rows = [...wall.querySelectorAll<HTMLElement>("[data-links-row]")];
  if (rows.length < 2) return;
  const host = wall.parentElement!;
  const center = (rows.length - 1) / 2;
  const cur = { v: center };
  let target = center;
  let lockUntil = 0;
  let scrolling = false;
  let scrollTimer = 0;
  let last: number[] = [];

  function layout(at: number) {
    gsap.set(wall, { y: `${-100 * at}%` });
    const h = rows[0].offsetHeight;
    rows.forEach((row, i) => {
      const t = Math.min(Math.abs(i - at), MAX_DIST) / MAX_DIST;
      const scale = mix(t, 1, 0.62);
      const dir = i > at ? -1 : 1;
      // Scaled rows leave gaps, so pull each row in by what it and every row between it and the active one lost.
      let y = (dir * h * (1 - scale)) / 2;
      for (let j = Math.ceil(Math.min(i, at)) + (Number.isInteger(Math.min(i, at)) ? 1 : 0); j < Math.max(i, at); j++) y += dir * h * (1 - scaleAt(j, at));
      gsap.set(row, { opacity: 0.16 + 0.84 * Math.pow(1 - t, 1.7), scale, y });
    });
  }
  const glide = (i: number) => gsap.to(cur, { v: i, duration: 0.34, ease: "power3.out", overwrite: true, onUpdate: () => layout(cur.v) });
  const mark = (i: number) => rows.forEach((row, j) => row.classList.toggle("is-active", j === i));
  const select = (i: number) => { target = i; glide(i); mark(i); };
  const nearest = (y: number) => {
    let best = target;
    let min = Infinity;
    rows.forEach((row, i) => {
      const r = row.getBoundingClientRect();
      const d = Math.abs((r.top + r.bottom) / 2 - y);
      if (d < min) { min = d; best = i; }
    });
    return best;
  };
  const tryZone = (y: number) => {
    const now = performance.now();
    if (now < lockUntil) return;
    const i = nearest(y);
    if (i !== target) { select(i); lockUntil = now + LOCK_MS; }
  };

  layout(center);
  mark(center);
  setTimeout(() => layout(cur.v), 500);
  addEventListener("resize", () => layout(cur.v));

  lenis.on("scroll", () => {
    scrolling = true;
    clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => { scrolling = false; }, 180);
  });
  host.addEventListener("mousemove", (e) => {
    if (scrolling) return;
    if (e.clientX === last[0] && e.clientY === last[1]) return;
    last = [e.clientX, e.clientY];
    const w = wall.getBoundingClientRect();
    if (e.clientX >= w.left && e.clientX <= w.right) tryZone(e.clientY);
  });
  host.addEventListener("mouseleave", () => select(center));

  let touchY: number | null = null;
  let moved = false;
  host.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    touchY = e.touches[0].clientY;
    moved = false;
  }, { passive: true });
  host.addEventListener("touchmove", (e) => {
    if (touchY === null || e.touches.length !== 1) return;
    const y = e.touches[0].clientY;
    if (!moved && Math.abs(y - touchY) < 7) return;
    moved = true;
    tryZone(y);
  }, { passive: true });
  host.addEventListener("touchend", (e) => {
    if (touchY === null) return;
    touchY = null;
    const t = e.changedTouches[0];
    if (moved || !t) return;
    const i = nearest(t.clientY);
    if (i !== target) { if (e.cancelable) e.preventDefault(); select(i); }
  }, { passive: false });
  rows.forEach((row, i) => row.addEventListener("focusin", () => select(i)));
}

function typed(el: HTMLElement) {
  if (reducedMotion()) return;
  const text = el.textContent!.trim();
  el.textContent = "";
  el.style.minHeight = "1.2em";
  // Screen readers get the full sentence from a visually hidden copy; aria-label isn't allowed on a plain <p>.
  el.append(Object.assign(document.createElement("span"), { className: "sr-only", textContent: text }));
  const head = document.createElement("span");
  head.className = "type-ch is-on";
  const chars = [head, ...[...text].map((c) => {
    const s = document.createElement("span");
    s.className = "type-ch";
    s.textContent = c;
    s.setAttribute("aria-hidden", "true");
    return s;
  })];
  head.setAttribute("aria-hidden", "true");
  el.append(...chars);
  let run = 0;
  let cursor = 0;
  let shown = 0;
  const setCursor = (i: number) => { chars[cursor].classList.remove("is-cursor"); cursor = i; chars[i].classList.add("is-cursor"); };
  const show = (n: number) => {
    for (let k = shown + 1; k <= n; k++) chars[k].classList.add("is-on");
    for (let k = shown; k > n; k--) chars[k].classList.remove("is-on");
    shown = n;
  };
  const type = () => {
    const mine = ++run;
    let i = 0;
    show(0);
    setCursor(0);
    const step = () => {
      if (mine !== run) return;
      show(i);
      setCursor(i);
      if (i < chars.length - 1) { i++; setTimeout(step, 32); }
    };
    step();
  };
  const reset = () => { run++; show(0); setCursor(0); };
  // The section is id="join" now; its data attribute is the stable hook (Edge review round 2: "#links" no longer existed).
  ScrollTrigger.create({ trigger: "[data-links]", start: "top 70%", end: "bottom 30%", onEnter: type, onEnterBack: type, onLeave: reset, onLeaveBack: reset });
}

function chroma(wall: HTMLElement) {
  let last = -1;
  const roll = () => {
    let i: number;
    do { i = Math.floor(Math.random() * DIRS.length); } while (i === last);
    last = i;
    wall.style.setProperty("--cx", `${(DIRS[i][0] * CHROMA).toFixed(2)}px`);
    wall.style.setProperty("--cy", `${(DIRS[i][1] * CHROMA).toFixed(2)}px`);
    setTimeout(roll, 1150 + Math.random() * 950);
  };
  roll();
}

export function init() {
  const wall = document.querySelector<HTMLElement>("[data-links-wall]");
  if (!wall) return;
  carousel(wall);
  const line = document.querySelector<HTMLElement>("[data-links-typed]");
  if (line) typed(line);
  if (!reducedMotion()) chroma(wall);
}
