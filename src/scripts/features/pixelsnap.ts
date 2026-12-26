// Pixel snapping and fitting for Greystrom Pixel (owner, 2026-11-10: "[GREYSTROM] looks stretched", "text runs off
// small screens: why am I finding these by hand?", "our changes must not affect other places").
//
// The font is drawn on a grid: 1 font pixel = 1/8 em (128 of 1024 units). It renders crisp only when one font pixel
// covers a whole number of screen pixels. At 100% zoom on a normal screen the design sizes (multiples of 8 px) do that.
// At 80% zoom, or 125% / 150% Windows scaling, 16 px text gets 1.6 or 2.5 screen pixels per font pixel, so some rows
// are drawn taller than others.
//
// Rules, in order (whole screen pixels as the unit):
//   1. crisp:  small text (font pixel <= 6 CSS px) moves to the nearest size where a font pixel is a whole number of
//              screen pixels. At 100% zoom this changes nothing.
//   2. fit:    text that crosses the SCREEN EDGE steps down one screen pixel per font pixel until it fits. Only the
//              screen edge: text inside clipping boxes (reveal masks, sliders) is left to its design.
//   3. header: if brand, menu and Join would touch, the compact header is used (measured, not a breakpoint).
//   4. position: the fixed header's text sits on whole screen pixels.
// Control: every change is logged in window.__pixelsnap. tools/checks/baseline.mjs fails if, at 100% zoom, anything
// changed that isn't a screen-edge fit, and compares every page's text sizes and positions with the approved build.
// Opt out for a subtree: data-snap-off.
const FONT = "Greystrom Pixel";
const MAX_PX = 6; // crisp step only for text up to 48 px; bigger type has enough screen pixels per font pixel

type Entry = { el: HTMLElement; fixed: boolean };
type Change = { el: string; text: string; from: string; to: string; why: "crisp" | "fit" | "header" | "leading" };
let changes: Change[] = [];

function targets(): Entry[] {
  const out: Entry[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n as HTMLElement;
    if (el.closest("svg, script, style, noscript, .sr-only, [data-snap-off]")) continue;
    if (![...el.childNodes].some((c) => c.nodeType === 3 && (c.textContent || "").trim())) continue;
    if (!getComputedStyle(el).fontFamily.includes(FONT)) continue;
    out.push({ el, fixed: !!el.closest(".nav, [data-nav]") });
  }
  return out;
}

const label = (el: HTMLElement) =>
  el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : "");

function setSize(el: HTMLElement, devUnits: number, dpr: number, why: Change["why"]) {
  const from = getComputedStyle(el).fontSize;
  el.style.setProperty("font-size", `${(devUnits * 8) / dpr}px`, "important"); // beats rules like .mover__formerly !important
  changes.push({ el: label(el), text: (el.textContent || "").trim().slice(0, 40), from, to: el.style.fontSize, why });
}

// How far the text crosses the screen edge. Text inside a clipping or scrolling box is that box's business (the Join
// band's words rise out of a mask on purpose); text cut by a clipping box is reported by tools/checks/edges.mjs.
function overflow(el: HTMLElement, vw: number) {
  const r = el.getBoundingClientRect();
  if (!r.width) return 0;
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(a).overflowX)) return 0;
  }
  return Math.max(r.right - vw, -r.left);
}

// Desktop header (768 px and up): brand, each menu item and the Join button, left to right, need at least 8 px between them.
function headerCollides() {
  if (innerWidth < 768) return false;
  const shown = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).display !== "none"; };
  const items = [
    ...document.querySelectorAll(".nav__brand-text, .nav__icon"),
    ...document.querySelectorAll(".nav__links > *"),
    ...document.querySelectorAll(".nav__join"),
  ].filter(shown).map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
  for (let i = 0; i + 1 < items.length; i++) if (items[i].right > items[i + 1].left - 8) return true;
  return false;
}

let busy = false;
function snap() {
  if (busy) return;
  busy = true;
  const dpr = window.devicePixelRatio || 1;
  const vw = document.documentElement.clientWidth;
  const list = targets();
  changes = [];
  // clear our previous values, then read the designed sizes
  for (const { el } of list) { el.style.removeProperty("font-size"); el.style.removeProperty("translate"); }
  const sizes = list.map(({ el }) => parseFloat(getComputedStyle(el).fontSize));
  // 1) crisp
  const units = sizes.map((fs, i) => {
    const device = (fs / 8) * dpr;
    if (!device || fs / 8 > MAX_PX || Math.abs(device - Math.round(device)) < 0.01) return device;
    const u = Math.max(1, Math.round(device));
    setSize(list[i].el, u, dpr, "crisp");
    return u;
  });
  // 2) fit: step down whole screen pixels per font pixel until it is back inside the screen (never below 1)
  list.forEach(({ el }, i) => {
    let u = Math.floor(units[i] + 0.01);
    if (overflow(el, vw) <= 0.5) return;
    for (let step = 0; step < 24 && u > 1; step++) {
      u -= 1;
      setSize(el, u, dpr, "fit");
      if (overflow(el, vw) <= 0.5) break;
    }
  });
  // 3) header fit: compact header when the full one would touch; if even that collides, step the header text down
  const root = document.documentElement;
  const menu = document.querySelector<HTMLElement>(".nav__menu");
  root.classList.remove("nav-compact");
  menu?.style.removeProperty("right");
  if (headerCollides()) {
    root.classList.add("nav-compact");
    // Compact menu ends 16 px before the Join button, measured (the CSS fallback's 104 px assumed a 16 px-text button).
    const join = document.querySelector(".nav__join"), box = menu?.offsetParent;
    if (menu && join && box) menu.style.setProperty("right", `${box.getBoundingClientRect().right - join.getBoundingClientRect().left + 16}px`);
    const head = list.filter(({ el, fixed }) => fixed && !el.closest(".mega"));
    for (let step = 0; step < 6 && headerCollides(); step++) {
      head.forEach(({ el }) => {
        const u = Math.floor((parseFloat(getComputedStyle(el).fontSize) / 8) * dpr + 0.01);
        if (u > 1) setSize(el, u - 1, dpr, "header");
      });
    }
  }
  // 4) leading: text that WRAPS gets real line spacing; single-line text is untouched (owner, 2026-11-11: FAQ questions
  //    and labels "have line height of zero when they wrap"). Labels use line-height 1 so their boxes stay tight; that
  //    is right for one line, but wrapped pixel letters fill the whole em and the lines touch. Measured per element:
  //    2+ line boxes and line-height under 1.2x -> pixel text 1.5x (up to 24 px) or 1.25x (bigger), other text 1.4x,
  //    rounded to whole screen pixels. Re-measured on every resize, so it only applies while the text actually wraps.
  for (const el of document.querySelectorAll<HTMLElement>("[data-snap-lh]")) { el.style.removeProperty("line-height"); el.removeAttribute("data-snap-lh"); }
  for (const el of document.querySelectorAll<HTMLElement>("body *")) {
    if (el.closest("svg, script, style, noscript, .sr-only, [data-snap-off]")) continue;
    const text = [...el.childNodes].filter((c) => c.nodeType === 3 && (c.textContent || "").trim());
    if (!text.length) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none") continue;
    const fs = parseFloat(cs.fontSize), lh = cs.lineHeight === "normal" ? fs * 1.2 : parseFloat(cs.lineHeight);
    if (!fs || lh / fs >= 1.2) continue;
    const range = document.createRange(); range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top)));
    if (tops.size < 2) continue;
    const pixel = cs.fontFamily.includes(FONT);
    const want = pixel ? (fs <= 24 ? 1.5 : 1.25) : 1.4;
    const px = Math.round(want * fs * dpr) / dpr;
    el.style.setProperty("line-height", `${px}px`);
    el.setAttribute("data-snap-lh", "");
    changes.push({ el: label(el), text: (el.textContent || "").trim().slice(0, 40), from: cs.lineHeight, to: `${px}px`, why: "leading" });
  }
  // 5) fixed header text onto whole screen pixels (its position doesn't change with scrolling)
  const rects = list.map(({ el, fixed }) => (fixed ? el.getBoundingClientRect() : null));
  list.forEach(({ el }, i) => {
    const r = rects[i];
    if (!r || !r.width || r.bottom <= 0) return; // skip while the header is slid out of view
    const dx = (Math.round(r.left * dpr) - r.left * dpr) / dpr;
    const dy = (Math.round(r.top * dpr) - r.top * dpr) / dpr;
    if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) el.style.setProperty("translate", `${dx.toFixed(3)}px ${dy.toFixed(3)}px`);
  });
  (window as unknown as { __pixelsnap: unknown }).__pixelsnap = { dpr, width: vw, compact: root.classList.contains("nav-compact"), changes };
  busy = false;
}

let zoomQuery: MediaQueryList | null = null;
function watchZoom() {
  zoomQuery?.removeEventListener("change", onZoom);
  zoomQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  zoomQuery.addEventListener("change", onZoom);
}
function onZoom() { watchZoom(); requestAnimationFrame(snap); }

export function init() {
  const run = () => requestAnimationFrame(() => requestAnimationFrame(snap));
  (document.fonts?.ready ?? Promise.resolve()).then(run);
  window.addEventListener("load", run, { once: true });
  let t = 0;
  window.addEventListener("resize", () => { clearTimeout(t); t = window.setTimeout(snap, 150); });
  watchZoom();
  // Text that appears later (scramble-in reveals, menus) is handled once it settles. Only text changes are watched,
  // not attributes, so our own style writes never re-trigger this.
  let m = 0;
  new MutationObserver(() => { clearTimeout(m); m = window.setTimeout(snap, 300); })
    .observe(document.body, { childList: true, characterData: true, subtree: true });
}
