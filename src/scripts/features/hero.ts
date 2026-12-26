import { gsap, ScrollTrigger, lenis, on, once, isMobile, reducedMotion } from "../core/runtime";
import { lockNavWidths } from "./nav";

const root = document.documentElement;
const rem = () => parseFloat(getComputedStyle(root).fontSize);

function revealContent(el: HTMLElement, instant: boolean) {
  if (instant) el.style.transition = "none";
  el.style.opacity = "1";
  el.style.pointerEvents = "auto";
}

function maskBrandText(text: HTMLElement) {
  const inner = document.createElement("div");
  inner.className = "brand-inner";
  inner.textContent = text.textContent!.trim();
  const mask = document.createElement("div");
  mask.className = "brand-mask";
  mask.append(inner);
  text.textContent = "";
  text.append(mask);
  return inner;
}

function initLogo() {
  const wordmark = document.querySelector<HTMLElement>("[data-wordmark]")!;
  const brandText = document.querySelector<HTMLElement>("[data-brand-text]")!;
  const letters = gsap.utils.toArray<HTMLElement>("[data-letter]");
  
  const heroBody = document.querySelector<HTMLElement>(".hero__body")!;
  const homeParent = wordmark.parentElement!;
  const contentEls = gsap.utils.toArray<HTMLElement>("[data-hide-content]");
  const scrambleEls = gsap.utils.toArray<HTMLElement>("[data-scramble-in]");
  const reduce = reducedMotion();

  const first = !root.classList.contains("repeat-visit");
  try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {}

  const brandOriginal = brandText.textContent!.trim();
  gsap.set(wordmark, { visibility: "hidden" });
  if (first && !reduce) lenis.stop();

  let brandInner: HTMLElement;
  let scrollTl: gsap.core.Timeline | null = null;
  let proxy: HTMLElement | null = null;

  // Owner (2026-11-09): the hero wordmark must not cover the picture, so it spans ~55% of the width (rebuild: ~79%).
  // Sized by math, not by hand (owner, 2026-11-10: the "M" ran off small screens). The wordmark is 53 logo pixels wide
  // (9 letters x 5 + 8 gaps) and 1 logo pixel = 2.0625em. Take the largest logo pixel that is a WHOLE number of screen
  // pixels (crisp dither) and fits the same share of the *visible* width as before (clientWidth: no scrollbar), capped by
  // the rebuild's rem limit. The old version let GSAP round the font size up (2.64 -> 3 px = 13% wider) and measured
  // innerWidth, which includes the scrollbar, so the last letter could cross the edge.
  const COLS = 53, UNIT = 2.0625;
  const heroFS = () => {
    const vw = document.documentElement.clientWidth, dpr = window.devicePixelRatio || 1, small = innerWidth < 768;
    const css = Math.min((vw * (small ? 0.79 : 0.5466)) / COLS, rem() * (small ? 0.95 : 0.66) * UNIT); // CSS px per logo pixel
    return Math.max(1, Math.floor(css * dpr)) / dpr / UNIT;
  };
  // The nav end state: one logo pixel = 2 screen px (see .wordmark in shell.css).
  const finalFS = () => (innerWidth < 768 ? rem() * 0.026 : 2 / 2.0625);

  function placeHero() {
    const small = innerWidth < 768;
    if (small && wordmark.parentElement !== heroBody) heroBody.append(wordmark);
    if (!small && wordmark.parentElement !== homeParent) homeParent.append(wordmark);
    wordmark.style.fontSize = `${heroFS()}px`; // set directly: gsap.set would round it to a whole px again
    gsap.set(wordmark, { x: 0, y: 0, scale: 1, transformOrigin: "0 0", opacity: 1, visibility: "visible" });
    const r = wordmark.getBoundingClientRect();
    const bottom = small ? heroBody.getBoundingClientRect().top + heroBody.offsetHeight : innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const x = document.documentElement.clientWidth / 2 - (r.left + r.width / 2); // centre on the visible width
    gsap.set(wordmark, { x: Math.round(x * dpr) / dpr, y: bottom - r.bottom - rem() * 4.4 });
  }

  function destroyScroll() {
    scrollTl?.scrollTrigger?.kill();
    scrollTl?.kill();
    proxy?.remove();
    scrollTl = null;
    proxy = null;
  }

  function buildScroll() {
    proxy = document.createElement("div");
    Object.assign(proxy.style, { position: "absolute", top: "0", left: "0", width: "1px", height: "48vh", pointerEvents: "none" });
    document.body.append(proxy);
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: proxy, start: "top top", end: "bottom top", scrub: 0.25, invalidateOnRefresh: true,
        onToggle: (self) => { wordmark.style.willChange = self.isActive ? "transform" : ""; },
      },
    });
    tl.to(brandInner, { yPercent: -100, stagger: 0.02, ease: "power2.in", duration: 0.4 });
    const small = innerWidth < 768;
    if (small) {
      tl.to({}, { duration: 0.7 }, 0);
    } else {
      const toScale = () => {
        const was = wordmark.style.fontSize;
        const w0 = wordmark.offsetWidth;
        wordmark.style.fontSize = `${finalFS()}px`;
        const w1 = wordmark.offsetWidth;
        wordmark.style.fontSize = was;
        return w0 ? w1 / w0 : 1;
      };
      tl.fromTo(wordmark, { scale: 1 }, { scale: toScale, transformOrigin: "0 0", x: 0, y: 0, ease: "power2.inOut", duration: 1, immediateRender: false }, 0);
    }
    scrollTl = tl;
  }

  function scrambleIn() {
    lockNavWidths();
    const tasks = scrambleEls.map((el) => {
      const direct = el.childNodes.length === 1 && el.firstChild!.nodeType === Node.TEXT_NODE;
      if (direct) return [el];
      const leaves = [...el.querySelectorAll<HTMLElement>("*")].filter((c) => c.childNodes.length === 1 && c.firstChild!.nodeType === Node.TEXT_NODE);
      return leaves.length ? leaves : [el];
    });
    tasks.forEach((els, i) => {
      scrambleEls[i].style.visibility = "visible";
      els.forEach((el) => {
        const text = el.textContent!.trim();
        el.textContent = "";
        gsap.to(el, { delay: i * 0.15, duration: 0.8, scrambleText: { text, chars: "upperCase", speed: 0.5, revealDelay: 0 } });
      });
    });
    const longest = (tasks.length - 1) * 0.15 + 0.8;
    gsap.to(brandInner, { delay: longest, duration: 0.8, scrambleText: { text: brandOriginal, chars: "upperCase", speed: 0.6 } });
  }

  function honourHash() {
    const hash = location.hash;
    if (hash.length < 2) return;
    let target: Element | null = null;
    try { target = document.querySelector(hash); } catch { return; }
    if (!target) return;
    let cancelled = false;
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => addEventListener(t, () => { cancelled = true; }, { once: true, passive: true }));
    const until = Date.now() + 700;
    const jump = () => {
      if (cancelled) return;
      lenis.scrollTo(target as HTMLElement, { immediate: true, force: true });
      if (Date.now() < until) requestAnimationFrame(jump);
    };
    jump();
    history.replaceState(null, "", location.pathname + location.search);
  }

  // Polled, because a scrub that lands past its end on arrival never fires an update.
  setInterval(() => { if (scrollTl) root.classList.toggle("logo-solid", scrollTl.progress() >= 0.5); }, 150);

  once("reveal", () => {
    lenis.start();
    honourHash();
    root.classList.add("loader-done");
    brandInner = maskBrandText(brandText);
    const animated = !reduce;
    contentEls.forEach((el) => revealContent(el, first));
    if (!first || !animated) scrambleEls.forEach((el) => { el.style.visibility = "visible"; });
    placeHero();
    if (animated) gsap.from(letters, { yPercent: 104, stagger: 0.1, duration: 0.8, ease: "power2.out" });
    buildScroll();
    ScrollTrigger.refresh();
    if (first && animated) scrambleIn();
  });

  const rebuild = () => {
    destroyScroll();
    placeHero();
    buildScroll();
    ScrollTrigger.refresh();
  };

  on("replay-hero", () => {
    if (!scrollTl) return;
    rebuild();
    if (!reduce) gsap.fromTo(letters, { yPercent: 104 }, { yPercent: 0, stagger: 0.1, duration: 0.8, ease: "power2.out", overwrite: "auto" });
  });
  on("logo-end", () => {
    const st = scrollTl?.scrollTrigger;
    if (!scrollTl || !st) return;
    st.getTween?.()?.progress(1);
    scrollTl.progress(1);
    root.classList.add("logo-solid");
  });

  let timer = 0, lastW = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === lastW && isMobile()) return;
    lastW = innerWidth;
    clearTimeout(timer);
    timer = window.setTimeout(() => { if (scrollTl) rebuild(); }, 180);
  });
  // Viewport-height art box: the art spans hero plus featured, as in the reference.
  const setArt = () => {
    const f = document.querySelector<HTMLElement>("#featured");
    if (f) document.querySelector<HTMLElement>(".hero")!.style.setProperty("--hero-art-h", `${heroBody.offsetHeight + f.offsetHeight}px`);
  };
  setArt();
  addEventListener("load", setArt);
  addEventListener("resize", setArt);
}

function initPreview() {
  if (isMobile()) return;
  const float = document.querySelector<HTMLElement>("[data-preview]");
  if (!float) return; // No hover previews until the owner supplies mod clips.
  const items = gsap.utils.toArray<HTMLElement>("[data-preview-item]");
  const rows = gsap.utils.toArray<HTMLElement>("[data-preview-row]");
  const offset = 16, lerp = 0.32;
  let mouseX = 0, mouseY = 0, x = 0, y = 0, seeded = false, hovering = false, running = false;

  const tick = () => {
    x += (mouseX - x) * lerp;
    y += (mouseY - y) * lerp;
    float.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (hovering || Math.abs(mouseX - x) > 0.5 || Math.abs(mouseY - y) > 0.5) requestAnimationFrame(tick);
    else running = false;
  };
  const start = () => { if (!running) { running = true; requestAnimationFrame(tick); } };

  addEventListener("mousemove", (e) => {
    mouseX = Math.min(e.clientX + offset, innerWidth - float.offsetWidth - 8);
    mouseY = Math.min(e.clientY + offset, innerHeight - float.offsetHeight - 8);
    if (!seeded) { x = mouseX; y = mouseY; seeded = true; }
  }, { passive: true });

  rows.forEach((row, index) => {
    const video = items[index]?.querySelector("video");
    row.addEventListener("mouseenter", () => {
      hovering = true;
      start();
      items.forEach((it) => { it.style.transform = `translateY(${index * -100}%)`; });
      if (video) {
        if (video.preload === "none") { video.preload = "auto"; video.load(); }
        video.play().catch(() => {});
      }
    });
    row.addEventListener("mouseleave", () => { hovering = false; video?.pause(); });
  });
}

export function init() {
  document.querySelector(".site")?.classList.add("is-ready");
  initLogo();
  initPreview();
}
