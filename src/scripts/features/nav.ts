import { emit, isMobile, lenis, lockScroll, state, unlockScroll } from "../core/runtime";
import { resetFade } from "./loader";

const root = document.documentElement;

export function lockNavWidths() {
  document.querySelectorAll<HTMLElement>("[data-nav-link], [data-mods-toggle]").forEach((el) => {
    if (el.style.minWidth || !el.textContent!.trim() || isMobile()) return;
    el.style.minWidth = `${Math.ceil(el.getBoundingClientRect().width) + 1}px`;
  });
}

function navHeight(trigger: HTMLElement) {
  if (isMobile()) {
    const b = document.querySelector(".nav__body")!.getBoundingClientRect();
    return Math.max(40, Math.min(78, Math.round(b.bottom > 0 ? b.bottom + 4 : 56)));
  }
  const t = trigger.getBoundingClientRect();
  return Math.max(48, Math.min(120, Math.round(t.bottom > 0 ? t.bottom + 14 : 80)));
}

function initState() {
  const hero = document.querySelector<HTMLElement>("#hero");
  let lastY = scrollY;
  const update = () => {
    if (root.style.overflow === "hidden") return;
    const y = scrollY, h = hero?.getBoundingClientRect().height ?? 0;
    const canHide = y > (hero ? h * 0.45 : 80);
    root.classList.toggle("nav-solid", y > (hero ? h * 0.98 : 4));
    if (root.classList.contains("mods-open")) {
      root.classList.remove("nav-hidden");
      lastY = y;
      return;
    }
    if (canHide && y > lastY + 3) root.classList.add("nav-hidden");
    else if (y < lastY - 3 || !canHide) root.classList.remove("nav-hidden");
    lastY = y;
  };
  update();
  lenis.on("scroll", update);
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  addEventListener("load", update);
  addEventListener("pageshow", update);

  let peeking = false;
  addEventListener("mousemove", (e) => {
    if (!peeking && e.clientY <= 88) { peeking = true; root.classList.add("nav-peek"); }
    else if (peeking && e.clientY > 130) { peeking = false; root.classList.remove("nav-peek"); }
  }, { passive: true });
  document.addEventListener("mouseleave", () => { if (peeking) { peeking = false; root.classList.remove("nav-peek"); } });
}

type Closers = { mods: () => void; sub: () => void; lang: () => void };

function initMods(closers: Closers) {
  const trigger = document.querySelector<HTMLElement>("[data-mods-toggle]")!;
  if (!trigger) {
    // One mod: no menu, but the header height is still measured, from the first nav link.
    const link = document.querySelector<HTMLElement>(".nav__links > a")!;
    const publishLink = () => root.style.setProperty("--nav-h", `${navHeight(link)}px`);
    publishLink();
    addEventListener("resize", publishLink);
    document.fonts.ready.then(publishLink);
    return;
  }
  const mega = document.querySelector<HTMLElement>("[data-mods-mega]")!;
  const nav = trigger.closest<HTMLElement>("[data-mods-nav]")!;
  const publish = () => root.style.setProperty("--nav-h", `${navHeight(trigger)}px`);
  publish();
  addEventListener("resize", publish);
  document.fonts.ready.then(publish);

  let closeTimer = 0;
  const set = (open: boolean) => {
    if (open) {
      publish();
      clearTimeout(closeTimer);
      root.classList.remove("mods-closing");
    }
    state.modsOpen = open;
    // A closed (or closing) panel is out of the tab order and the accessibility tree (Edge review round 2).
    mega.inert = !open;
    root.classList.toggle("mods-open", open);
    nav.classList.toggle("is-open", open);
    trigger.setAttribute("aria-expanded", String(open));
    if (!open) {
      root.classList.add("mods-closing");
      clearTimeout(closeTimer);
      closeTimer = window.setTimeout(() => root.classList.remove("mods-closing"), 900);
    }
  };
  closers.mods = () => { if (root.classList.contains("mods-open")) set(false); };
  mega.inert = true;

  let sub: HTMLElement | null = null;
  const buildSub = () => {
    if (sub) return;
    sub = document.createElement("div");
    sub.className = "mods-sub";
    const inner = document.createElement("div");
    inner.className = "mods-sub__in";
    const list = document.createElement("div");
    list.className = "mods-sub__list";
    mega.querySelectorAll(".mega-card").forEach((c) => list.append(c.cloneNode(true)));
    // "All mods" (the desktop panel's last link) belongs in the phone list too (Edge review round 2).
    const all = mega.querySelector(".mega__all");
    if (all) list.append(all.cloneNode(true));
    inner.append(list);
    sub.append(inner);
    nav.append(sub);
  };
  const setSub = (open: boolean) => {
    buildSub();
    nav.classList.toggle("is-sub-open", open);
    trigger.setAttribute("aria-expanded", String(open));
  };
  closers.sub = () => { if (sub) setSub(false); };

  trigger.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isMobile()) return setSub(!nav.classList.contains("is-sub-open"));
    const next = !root.classList.contains("mods-open");
    if (next) closers.lang();
    set(next);
  });
  document.addEventListener("click", (e) => {
    const t = e.target as Element;
    if (root.classList.contains("mods-open") && !t.closest("[data-mods-mega]") && !t.closest("[data-mods-toggle]")) set(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.classList.contains("mods-open")) { set(false); trigger.focus(); }
  });
  // Keyboard order follows the open panel (Edge review round 2): the panel sits after the whole nav row in the DOM,
  // so Tab used to go Mods -> Devlog ... About -> panel -> Join. Now: Mods -> the panel's cards and "All mods" ->
  // (panel closes) Devlog; Shift+Tab walks the same way back.
  const panelLinks = () => [...mega.querySelectorAll<HTMLElement>("a[href]")];
  const firstNavLink = () => document.querySelector<HTMLElement>(".nav__links > a[href]");
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || isMobile() || !root.classList.contains("mods-open")) return;
    const links = panelLinks(), active = document.activeElement;
    if (!links.length) return;
    const go = (el: HTMLElement | null | undefined) => { if (!el) return; e.preventDefault(); el.focus(); };
    if (!e.shiftKey && active === trigger) go(links[0]);
    else if (!e.shiftKey && active === links[links.length - 1]) { const next = firstNavLink(); set(false); go(next); }
    else if (e.shiftKey && active === links[0]) go(trigger);
    else if (e.shiftKey && active === firstNavLink()) go(links[links.length - 1]);
  });
  addEventListener("wheel", (e) => {
    if (!root.classList.contains("mods-open")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.deltaY > 0) set(false);
  }, { passive: false, capture: true });
  let lastY = scrollY;
  addEventListener("scroll", () => {
    if (scrollY > lastY + 2 && root.classList.contains("mods-open")) set(false);
    lastY = scrollY;
  }, { passive: true });
}

function initMobileMenu(closers: Closers) {
  const btn = document.querySelector<HTMLElement>("[data-burger]")!;
  const menu = document.querySelector<HTMLElement>("#nav-menu")!;
  // Everything behind the open menu leaves the tab order, which is what traps focus here.
  const behind = () => [...document.querySelectorAll<HTMLElement>("#main, .site > footer, .site > .footer-wrap")];
  // The closed phone menu is hidden off-canvas: it must be inert too, so Tab and screen readers never reach its links
  // (Edge review round 2). On wider screens the same element is the visible desktop nav and stays live.
  const syncMenu = () => { menu.inert = isMobile() && !root.classList.contains("nav-open"); };
  syncMenu();
  matchMedia("(max-width:767px)").addEventListener("change", syncMenu);
  const set = (open: boolean) => {
    if (open === root.classList.contains("nav-open")) return;
    root.classList.toggle("nav-open", open);
    syncMenu();
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Close menu" : "Menu");
    behind().forEach((el) => { el.inert = open; });
    if (open) {
      closers.mods();
      closers.lang();
      lockScroll();
      menu.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
    } else {
      closers.sub();
      unlockScroll();
      btn.focus({ preventScroll: true });
    }
  };
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    set(!root.classList.contains("nav-open"));
  });
  menu.addEventListener("click", (e) => { if ((e.target as Element).closest("a")) set(false); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  addEventListener("resize", () => { if (innerWidth > 767) set(false); });
}

function initBrandClick() {
  if (!document.body.classList.contains("page-home")) return;
  const fade = document.querySelector<HTMLElement>("[data-fade]")!;
  document.addEventListener("click", (e) => {
    const brand = (e.target as Element).closest(".nav__brand");
    if (!brand) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    fade.classList.add("is-plain", "is-active");
    setTimeout(() => {
      lenis.scrollTo(0, { immediate: true, force: true });
      emit("replay-hero");
      setTimeout(() => {
        fade.classList.remove("is-active");
        setTimeout(() => fade.classList.remove("is-plain"), 420);
      }, 120);
    }, 430);
  }, true);
}

function initPageExit() {
  const fade = document.querySelector<HTMLElement>("[data-fade]")!;
  const norm = (p: string) => p.replace(/index\.html$/, "").replace(/\/+$/, "") || "/";
  let going = false;
  addEventListener("pageshow", (e) => { if (e.persisted) going = false; });
  document.addEventListener("click", (e) => {
    if (going || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
    if (!a || a.target === "_blank") return;
    const href = a.getAttribute("href")!;
    if (href === "#" || /^(mailto:|tel:)/.test(href)) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return;
    if (norm(url.pathname) === norm(location.pathname)) {
      if (url.hash) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      going = true;
      fade.classList.add("is-plain", "is-active");
      setTimeout(() => {
        lenis.scrollTo(0, { immediate: true, force: true });
        setTimeout(() => {
          fade.classList.remove("is-active");
          setTimeout(() => { fade.classList.remove("is-plain"); going = false; }, 450);
        }, 230);
      }, 400);
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    try { sessionStorage.setItem("homeLoaderSeen", "1"); } catch {}
    going = true;
    resetFade();
    fade.classList.add("is-away");
    fade.classList.add("is-plain", "is-exit", "is-active");
    setTimeout(() => { location.href = href; }, 190);
  }, true);
}

function initConsent() {
  const box = document.querySelector<HTMLElement>("[data-consent]");
  if (!box) return;
  let saved: string | null = null;
  try { saved = localStorage.getItem("consent"); } catch {}
  if (saved) return box.remove();
  box.hidden = false;
  box.addEventListener("click", (e) => {
    const choice = (e.target as Element).closest<HTMLElement>("[data-consent-choice]")?.dataset.consentChoice;
    if (!choice) return;
    try { localStorage.setItem("consent", choice); } catch {}
    emit("consent", choice);
    box.remove();
  });
}

export function init() {
  const closers: Closers = { mods: () => {}, sub: () => {}, lang: () => {} };
  initState();
  initMods(closers);
  initMobileMenu(closers);
  initBrandClick();
  initPageExit();
  initConsent();
  document.fonts.ready.then(lockNavWidths);
}
