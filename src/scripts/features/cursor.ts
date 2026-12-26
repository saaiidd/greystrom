import { finePointer, reducedMotion } from "../core/runtime";

const HIT = 'a,button,[role="button"],[role="link"],[role="tab"],input,textarea,select,label,summary,[data-cursor-hit]';
const TEXT = "p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,dd,dt,td,th,.about__row div,.footer__bar>div:first-child";
const NOTEXT = ".mod-table,.preview,#art-direction,.wordmark";

type Box = { left: number; right: number; top: number; bottom: number };

export function init() {
  if (!finePointer()) return;
  const root = document.documentElement;
  const blob = document.createElement("div");
  blob.className = "cursor-blob";
  const dot = document.createElement("div");
  dot.className = "cursor-dot";
  const arrow = document.createElement("div");
  arrow.className = "cursor-arrow";
  arrow.innerHTML = '<span><svg viewBox="0 0 24 24" fill="#fff" stroke="rgba(10,12,20,.5)" stroke-width="1.1" stroke-linejoin="round"><path d="M4 3.5 10.2 20l2.3-6.6L19.5 11z"/></svg></span>';
  document.body.append(blob, dot, arrow);
  root.classList.add("cursor-on");

  let mx = innerWidth / 2, my = innerHeight / 2, bx = mx, by = my, ready = false;
  let boxes: Box[] | null = null, boxesEl: Element | null = null, boxesAt = 0, glyph: Element | null = null;

  const lineBoxes = (el: Element) => {
    const now = Date.now();
    if (boxesEl === el && boxes && now - boxesAt < 250) return boxes;
    const range = document.createRange();
    range.selectNodeContents(el);
    const out: Box[] = [];
    for (const b of range.getClientRects()) {
      if (b.width <= 0.5 || b.height <= 0.5) continue;
      const same = out.find((g) => Math.min(g.bottom, b.bottom) - Math.max(g.top, b.top) > Math.min(g.bottom - g.top, b.height) * 0.55);
      if (same) {
        same.left = Math.min(same.left, b.left);
        same.right = Math.max(same.right, b.right);
        same.top = Math.min(same.top, b.top);
        same.bottom = Math.max(same.bottom, b.bottom);
      } else out.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom });
    }
    boxesEl = el; boxes = out; boxesAt = now;
    return out;
  };
  const onGlyphs = (el: Element) => {
    const rs = lineBoxes(el);
    return !rs.length || rs.some((b) => mx >= b.left - 2 && mx <= b.right + 2 && my >= b.top - 1 && my <= b.bottom + 1);
  };

  addEventListener("mousemove", (e) => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate(${mx}px,${my}px) translate(-50%,-50%)`;
    arrow.style.transform = `translate(${mx}px,${my}px) translate(-3px,-3px)`;
    if (!ready) { ready = true; bx = mx; by = my; root.classList.add("cursor-ready"); }
    const target = e.target as Element;
    const hit = target.closest?.(HIT) ?? null;
    root.classList.toggle("cursor-hover", !!hit);
    let text = !hit && target.closest ? target.closest(TEXT) : null;
    if (text && (target.closest(NOTEXT) || !onGlyphs(text))) text = null;
    if (glyph && glyph !== text) glyph.classList.remove("glyph-hit");
    text?.classList.add("glyph-hit");
    glyph = text;
    root.classList.toggle("cursor-text", !!text);
  }, { passive: true });
  document.addEventListener("mouseleave", () => root.classList.remove("cursor-ready"));
  document.addEventListener("mouseenter", () => { if (ready) root.classList.add("cursor-ready"); });

  const reduce = reducedMotion();
  const loop = () => {
    const k = reduce ? 1 : 0.18;
    bx += (mx - bx) * k;
    by += (my - by) * k;
    blob.style.transform = `translate3d(${Math.round(bx)}px,${Math.round(by)}px,0) translate(-50%,-50%)`;
    requestAnimationFrame(loop);
  };
  loop();
}
