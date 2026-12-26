import { gsap, ScrollTrigger, SplitText, state, on, emit, reducedMotion, isMobile } from "../core/runtime";

type Tier = { name: string; title: string; price: string; period: string; summary: string; note: string; perks: string[]; featured?: boolean };

const START_SCALE = 0.976;
const INSET_REM = 0.35;
const BLUR = 20;
const GRID_START = 0.9;

// Video work waits for a scroll glide to finish so it can't cause a dropped frame mid-glide.
function whenSettled(fn: () => void) {
  if (!state.snapping) return fn();
  const check = () => (state.snapping ? requestAnimationFrame(check) : fn());
  requestAnimationFrame(check);
}

export function init() {
  const sec = document.querySelector<HTMLElement>("[data-community]");
  if (!sec) return;
  const $ = <T extends HTMLElement>(s: string) => sec.querySelector<T>(s)!;
  const reduce = reducedMotion();
  const stage = $("[data-comm-stage]");
  const grid = $("[data-comm-grid]");
  const lead = $(".comm__lead");
  const numEl = $("[data-comm-count]");
  const brandEl = $("[data-comm-brand]");
  const panel = $("[data-comm-panel]");
  const headEl = $("[data-comm-headline]");
  const pName = $("[data-comm-name]");
  const pPrice = $("[data-comm-price]");
  const pPeriod = $("[data-comm-period]");
  const pSum = $("[data-comm-summary]");
  const pPerks = $("[data-comm-perks]");
  const note = $("[data-comm-note]");
  const noteText = $("[data-comm-note-text]");
  const pCta = $("[data-comm-cta]");
  const tabs = [...sec.querySelectorAll<HTMLButtonElement>(".comm__tab")];
  const vids = [...sec.querySelectorAll<HTMLVideoElement>(".comm__vid")];
  const tiers: Tier[] = JSON.parse($("[data-comm-tiers]").textContent!);
  const target = Number(numEl.dataset.commCount);
  const brandText = brandEl.textContent!;

  let cur = Math.max(0, tabs.findIndex((t) => t.classList.contains("is-active")));
  let words: HTMLElement[] | null = null;
  let played = false;
  let armed = false;
  let lastPlay = 0;
  let timers: number[] = [];
  let zoom: gsap.core.Tween | null = null;
  let blur: gsap.core.Tween | null = null;
  let preloaded = false;
  const counter = { v: 0 };

  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
  const format = (n: number) => n.toLocaleString("en-US");

  // Tier markup is server-rendered; only the perk list is rebuilt, and perks accumulate up the tiers.
  const perksFor = (i: number) => [...new Set(tiers.slice(0, i + 1).flatMap((t) => t.perks))];
  function buildPerks(i: number) {
    pPerks.replaceChildren(...perksFor(i).map((text) => {
      const li = document.createElement("li");
      li.className = "comm__perk";
      const mark = document.createElement("span");
      mark.className = "comm__perk-mark";
      mark.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = text;
      li.append(mark, label);
      return li;
    }));
  }
  const panelEls = () => [$(".comm__panel-id"), $(".comm__panel-price"), pSum, ...pPerks.querySelectorAll<HTMLElement>(".comm__perk"), pCta];

  function playPanel() {
    if (reduce) return;
    // Two-column perks fade in visual reading order, not DOM order.
    const perks = [...pPerks.querySelectorAll<HTMLElement>(".comm__perk")].sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return Math.round(ra.top) - Math.round(rb.top) || ra.left - rb.left;
    });
    const rise = [$(".comm__panel-id"), $(".comm__panel-price"), pSum, ...perks];
    gsap.killTweensOf([...rise, pCta]);
    gsap.set([...rise, pCta], { autoAlpha: 0 });
    gsap.timeline()
      .to(rise, { autoAlpha: 1, duration: 0.9, ease: "sine.inOut", stagger: 0.09 })
      .to(pCta, { autoAlpha: 1, duration: 0.7, ease: "sine.inOut" }, rise.length * 0.09);
  }

  function renderTier(i: number, animate: boolean) {
    const t = tiers[i];
    if (!t) return;
    cur = i;
    pName.className = `comm__panel-name is-${t.name.toLowerCase()}`;
    pName.textContent = t.title;
    pPrice.textContent = t.price;
    pPeriod.textContent = t.period;
    pSum.textContent = t.summary;
    noteText.textContent = t.note;
    note.classList.toggle("is-empty", !t.note);
    buildPerks(i);
    tabs.forEach((tab, j) => {
      const on = j === i;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute("aria-labelledby", tabs[i].id);
    panel.classList.add("is-in");
    if (animate && !reduce) playPanel();
    else { gsap.killTweensOf(panelEls()); gsap.set(panelEls(), { clearProps: "opacity,visibility,transform" }); }
  }

  function lockPanelHeight() {
    const prev = cur;
    const hadIn = panel.classList.contains("is-in");
    panel.style.minHeight = "";
    if (isMobile()) return;
    panel.classList.add("is-in");
    let max = 0;
    tiers.forEach((_, i) => { renderTier(i, false); max = Math.max(max, panel.offsetHeight); });
    panel.style.minHeight = `${max}px`;
    renderTier(prev, false);
    if (!hadIn) panel.classList.remove("is-in");
  }

  const startInset = () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const side = INSET_REM * rem;
    const top = side + Math.max(0, ((1 - START_SCALE) / START_SCALE) * 0.5 * (innerWidth - innerHeight));
    return `inset(${top}px ${side}px ${top}px ${side}px)`;
  };

  function stageRest() {
    zoom?.kill(); blur?.kill();
    zoom = blur = null;
    gsap.set(stage, { clearProps: "transform,clipPath,filter,willChange" });
    gsap.set(lead, { clearProps: "transform,willChange" });
  }
  const gridFinal = () => { gsap.killTweensOf(grid); gsap.set(grid, { clearProps: "transform,willChange,filter" }); };

  function zoomIn(dur: number) {
    zoom?.kill();
    gsap.set(stage, { clipPath: startInset(), scale: START_SCALE, transformOrigin: "50% 50%" });
    zoom = gsap.to(stage, { clipPath: "inset(0rem)", scale: 1, duration: dur, ease: "power2.inOut", onComplete: () => { gsap.set(stage, { clearProps: "transform,clipPath" }); } });
  }
  function blurIn(dur: number) {
    blur?.kill();
    gsap.set(stage, { filter: `blur(${BLUR}px)` });
    blur = gsap.to(stage, { filter: "blur(0px)", duration: dur, ease: "power2.out", onComplete: () => { gsap.set(stage, { clearProps: "filter" }); } });
  }
  function gridZoom() {
    gsap.killTweensOf(grid);
    gsap.set(grid, { scale: GRID_START, transformOrigin: "50% 50%" });
    gsap.to(grid, { scale: 1, duration: 4, ease: "power2.out" });
  }

  function assignClips() {
    const pool = (grid.dataset.pool ?? "").split("|").filter(Boolean);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    vids.forEach((v, i) => { v.src = pool[i % pool.length]; });
  }
  function preloadGrid() {
    if (preloaded) return;
    preloaded = true;
    whenSettled(() => vids.forEach((v) => { v.preload = "auto"; v.load(); }));
  }
  function playGrid() {
    whenSettled(() => vids.forEach((v, i) => setTimeout(() => {
      v.muted = true;
      v.play().catch(() => setTimeout(() => v.play().catch(() => {}), 600));
    }, i * 110)));
  }

  const linkWord = headEl.dataset.commLink;
  function setupHeadline() {
    const split = new SplitText(headEl, { type: "words", wordsClass: "comm__word" });
    (split.words as HTMLElement[]).forEach((word) => {
      const mask = document.createElement("span");
      mask.className = "comm__wmask";
      word.replaceWith(mask);
      mask.append(word);
      if (word.textContent!.replace(/\W/g, "") === linkWord) {
        word.classList.add("comm__hlink");
        word.setAttribute("role", "link");
        word.tabIndex = 0;
        const go = () => emit("glide", "[data-links]");
        word.addEventListener("click", go);
        word.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      }
    });
    words = split.words as HTMLElement[];
    gsap.set(words, played ? { yPercent: 0, autoAlpha: 1 } : { yPercent: 118, autoAlpha: 0 });
  }
  function revealHead() {
    gsap.set(headEl, { autoAlpha: 1 });
    if (!words) return;
    gsap.killTweensOf(words);
    gsap.fromTo(words, { yPercent: 118, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.75, ease: "expo.out", stagger: 0.14 });
  }
  function headFinal() {
    gsap.set(headEl, { autoAlpha: 1 });
    if (words) gsap.set(words, { yPercent: 0, autoAlpha: 1 });
  }

  function countUp(dur: number) {
    gsap.killTweensOf(counter);
    counter.v = 0;
    numEl.textContent = "0";
    gsap.to(counter, { v: target, duration: dur, ease: "power2.out", onUpdate: () => { numEl.textContent = format(Math.round(counter.v)); }, onComplete: () => { numEl.textContent = format(target); } });
  }
  function reveal() {
    countUp(3.2);
    later(() => {
      gsap.killTweensOf(brandEl);
      gsap.fromTo(brandEl, { opacity: 1 }, { duration: 0.5, ease: "none", scrambleText: { text: brandText, chars: "upperCase", speed: 0.7, revealDelay: 0.1, tweenLength: false } });
    }, 140);
    later(revealHead, 1750);
    later(() => renderTier(cur, true), 520);
  }

  function primeContent() {
    clearTimers();
    gsap.set(lead, { opacity: 0, y: 16 });
    numEl.textContent = "0";
    gsap.set(headEl, { autoAlpha: 0 });
    if (words) { gsap.killTweensOf(words); gsap.set(words, { yPercent: 118, autoAlpha: 0 }); }
    panel.classList.remove("is-in");
    gsap.killTweensOf(panelEls());
    gsap.set(panelEls(), { autoAlpha: 0 });
  }
  function primeArmed() {
    if (played || reduce) return;
    sec!.classList.add("is-primed");
    preloadGrid();
    gsap.set(stage, { clipPath: startInset(), scale: START_SCALE, transformOrigin: "50% 50%", filter: `blur(${BLUR}px)` });
    gsap.set(grid, { scale: GRID_START, transformOrigin: "50% 50%" });
    primeContent();
  }

  function play(withEntrance: boolean) {
    clearTimers();
    lastPlay = Date.now();
    sec!.classList.remove("is-primed");
    if (withEntrance) { zoomIn(1.8); blurIn(1.4); gridZoom(); later(stageRest, 1900); }
    else { stageRest(); gridFinal(); }
    preloadGrid();
    playGrid();
    gsap.to(lead, { opacity: 1, y: 0, duration: 0.85, ease: "power2.out", clearProps: "transform,willChange" });
    later(reveal, withEntrance ? 720 : 60);
    later(() => { stageRest(); gridFinal(); gsap.set(lead, { opacity: 1 }); gsap.set(lead, { clearProps: "transform,willChange" }); headFinal(); }, 5200);
  }
  function replay() {
    clearTimers();
    played = false;
    primeContent();
    requestAnimationFrame(() => requestAnimationFrame(() => { played = true; play(false); }));
  }

  let lastAnchor = 0;
  on("anchor", (hash) => {
    if (hash !== "#community" || performance.now() - lastAnchor < 1400) return;
    lastAnchor = performance.now();
    setTimeout(replay, 1000);
  });

  tabs.forEach((tab, i) => {
    let hover = 0;
    tab.addEventListener("click", () => { clearTimeout(hover); if (i !== cur) renderTier(i, true); });
    tab.addEventListener("mouseenter", () => { clearTimeout(hover); hover = window.setTimeout(() => { if (i !== cur) renderTier(i, true); }, 130); });
    tab.addEventListener("mouseleave", () => clearTimeout(hover));
    tab.addEventListener("keydown", (e) => {
      const n = tabs.length;
      const next = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      renderTier(next, true);
      tabs[next].focus();
    });
  });

  if (reduce) {
    numEl.textContent = format(target);
    lockPanelHeight();
    return;
  }

  assignClips();
  primeContent();
  document.fonts.ready.then(() => { setupHeadline(); lockPanelHeight(); if (!played) primeContent(); });

  const offScreen = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target as HTMLVideoElement;
    if (!e.isIntersecting) v.pause();
    else if (played && !state.snapping) v.play().catch(() => {});
  }), { rootMargin: "200px 0px" });
  vids.forEach((v) => offScreen.observe(v));

  on("community:arm", () => { armed = true; primeArmed(); });

  ScrollTrigger.create({ trigger: sec, start: "top center", end: "bottom center", onToggle: (self) => {
    if (self.isActive && !played) { played = true; play(armed); }
  } });
  const rewind = () => { played = false; armed = false; sec!.classList.remove("is-primed"); stageRest(); gridFinal(); primeContent(); };
  ScrollTrigger.create({ trigger: sec, start: "top bottom", end: "bottom top", onEnter: preloadGrid, onEnterBack: preloadGrid, onLeave: rewind, onLeaveBack: rewind });

  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest?.('a[href$="#community"]') || pCta.contains(e.target as Node)) return;
    setTimeout(() => { if (Date.now() - lastPlay >= 1400) replay(); }, 1000);
  });

  let resize = 0;
  addEventListener("resize", () => {
    clearTimeout(resize);
    resize = window.setTimeout(() => {
      lockPanelHeight();
      if (played) return;
      if (armed) primeArmed(); else primeContent();
    }, 200);
  });
}
