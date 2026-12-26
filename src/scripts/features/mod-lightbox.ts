import { finePointer, reducedMotion } from "../core/runtime";
import { pageDialog } from "./mod-dialog";

const ZOOM_MAX = 2.5, ZOOM_SETTLE = 760, TRACK_DROP = 700, WRAP_JUMP = 160, CLOSE_MS = 400;
const AXIS_LOCK = 8, EDGE_DAMP = 0.35, COMMIT = 0.18, FLING_PX = 24, FLING_SPEED = 0.45;
const pad = (n: number) => String(n).padStart(2, "0");
const html = document.documentElement;

function zoomCursor(items: HTMLElement[]) {
  if (!finePointer() || reducedMotion()) return;
  const cursor = document.createElement("div");
  cursor.className = "zoomcur";
  cursor.setAttribute("aria-hidden", "true");
  cursor.innerHTML = '<div class="zoomcur__inner"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7.25"></circle><line x1="15.9" y1="15.9" x2="21" y2="21"></line><line x1="10.5" y1="7.6" x2="10.5" y2="13.4"></line><line x1="7.6" y1="10.5" x2="13.4" y2="10.5"></line></svg></div>';
  document.body.append(cursor);

  let tx = 0, ty = 0, x = 0, y = 0, on = false, raf = 0, placed = false;
  const loop = () => {
    x += (tx - x) * 0.22;
    y += (ty - y) * 0.22;
    cursor.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
    raf = on || Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => { raf ||= requestAnimationFrame(loop); };
  const show = (state: boolean) => {
    on = state;
    cursor.classList.toggle("is-on", state);
    if (!state) cursor.classList.remove("is-down");
    html.classList.toggle("zoomcur-hover", state);
    if (state) wake();
  };

  document.addEventListener("mousemove", (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!placed) { x = tx; y = ty; placed = true; }
    wake();
  }, { passive: true });
  document.addEventListener("mouseup", () => cursor.classList.remove("is-down"));

  items.forEach((item) => {
    item.addEventListener("mouseenter", () => show(true));
    item.addEventListener("mouseleave", () => show(false));
    item.addEventListener("mousedown", (e) => {
      if (!(e.target as Element).closest("[data-cmp-handle]")) cursor.classList.add("is-down");
    });
    item.querySelectorAll("[data-cmp-handle]").forEach((handle) => {
      handle.addEventListener("mouseenter", () => show(false));
      handle.addEventListener("mouseleave", () => show(true));
    });
  });
  return () => show(false);
}

export function init() {
  const el = document.querySelector<HTMLDialogElement>("[data-lb]");
  const track = el?.querySelector<HTMLElement>("[data-lb-track]");
  if (!el || !track) return;
  const slides = [...el.querySelectorAll<HTMLElement>("[data-lb-slide]")];
  const current = el.querySelector<HTMLElement>("[data-lb-current]")!;
  const closeButton = el.querySelector<HTMLElement>("[data-lb-close]")!;
  const stage = el.querySelector<HTMLElement>(".lb__viewport")!;

  let index = 0, zoomAnimating = false, slideAnimating = false, zoomTimer = 0, dropTimer = 0, wrapTimer = 0;

  const fullImage = (i = index) => slides[i]?.querySelector<HTMLImageElement>("[data-full]") ?? null;

  // Controls sit against the fitted image, so its rect is written to CSS variables whenever it can have changed.
  const writeFit = (r: DOMRect) => {
    el.style.setProperty("--lb-fit-l", `${r.left}px`);
    el.style.setProperty("--lb-fit-t", `${r.top}px`);
    el.style.setProperty("--lb-fit-h", `${r.height}px`);
    el.style.setProperty("--lb-fit-r", `${innerWidth - r.right}px`);
  };

  const measure = () => {
    const image = fullImage();
    if (!image) return;
    if (!image.complete || !image.naturalWidth) {
      image.addEventListener("load", measure, { once: true });
      return;
    }
    const r = image.getBoundingClientRect();
    if (r.width && r.height && !el.classList.contains("is-zoomed") && !zoomAnimating && !slideAnimating) writeFit(r);
  };

  // Measured without the zoom transform, so a resize while zoomed still places the controls correctly.
  const measureZoomed = () => {
    const image = fullImage();
    if (!image?.complete || !image.naturalWidth || !el.classList.contains("is-zoomed")) return;
    const host = image.closest<HTMLElement>("[data-cmp]") ?? image;
    host.style.transition = "none";
    host.style.transform = "none";
    writeFit(image.getBoundingClientRect());
    host.style.transform = "";
    void host.offsetWidth;
    host.style.transition = "";
  };

  // Only the shown slide is in the accessibility tree and the tab order (the others sit off to the side of the
  // track); its position is announced politely, e.g. "Screenshot 3 of 16" (Edge review round 2).
  const status = el.querySelector<HTMLElement>("[data-lb-status]");
  const activate = () => {
    slides.forEach((s, n) => { s.inert = n !== index; });
    if (status) status.textContent = `${slides[index].classList.contains("is-cmp") ? "Before and after" : "Screenshot"} ${index + 1} of ${slides.length}`;
  };
  slides.forEach((s, n) => { s.inert = n !== 0; });

  const render = (animate: boolean) => {
    slideAnimating = animate;
    track.style.transition = animate ? "transform .5s ease" : "none";
    track.style.transform = `translateX(-${index * 100}%)`;
  };

  const load = (i: number) => {
    [i, (i + 1) % slides.length].forEach((n) => {
      const image = fullImage(n);
      if (image?.dataset.src && !image.getAttribute("src")) image.src = image.dataset.src;
    });
  };

  const goTo = (target: number, animate = true) => {
    const wrapped = target < 0 || target >= slides.length;
    index = (target + slides.length) % slides.length;
    load(index);
    current.textContent = pad(index + 1);
    activate();
    if (wrapped && animate && slides.length > 2) {
      clearTimeout(wrapTimer);
      slideAnimating = false;
      track.style.transition = "opacity .15s ease";
      track.style.opacity = "0";
      wrapTimer = window.setTimeout(() => {
        render(false);
        track.style.transition = "opacity .25s ease";
        track.style.opacity = "1";
        requestAnimationFrame(measure);
      }, WRAP_JUMP);
      return;
    }
    render(animate);
    if (!animate) requestAnimationFrame(measure);
  };

  const clearZoom = () => {
    el.classList.remove("is-zoomed");
    html.classList.remove("lb-zoomed");
  };

  const hideCursor = zoomCursor([...el.querySelectorAll<HTMLElement>("[data-full]:not([data-cmp] [data-full]), [data-cmp]")]);

  const dialog = pageDialog(el, {
    closeMs: CLOSE_MS,
    focus: () => closeButton,
    onClose: () => { clearZoom(); hideCursor?.(); },
  });

  const open = (i: number) => {
    clearZoom();
    clearTimeout(dropTimer);
    clearTimeout(wrapTimer);
    stage.style.zIndex = "";
    track.style.opacity = "1";
    dialog.open();
    goTo(i, false);
  };

  const toggleZoom = () => {
    if (!el.classList.contains("is-zoomed")) {
      const r = fullImage()?.getBoundingClientRect();
      if (r?.width && r.height) el.style.setProperty("--lb-zoom", String(Math.max(1, Math.min(innerWidth / r.width, innerHeight / r.height, ZOOM_MAX))));
    }
    const zoomed = el.classList.toggle("is-zoomed");
    html.classList.toggle("lb-zoomed", zoomed);
    clearTimeout(dropTimer);
    if (zoomed) stage.style.zIndex = "20";
    else dropTimer = window.setTimeout(() => { stage.style.zIndex = ""; }, TRACK_DROP);
    zoomAnimating = true;
    clearTimeout(zoomTimer);
    zoomTimer = window.setTimeout(() => { zoomAnimating = false; measure(); }, ZOOM_SETTLE);
  };

  document.querySelectorAll<HTMLElement>("[data-lb-open]").forEach((button) => {
    button.addEventListener("click", () => open(Number(button.dataset.lbOpen)));
  });
  closeButton.addEventListener("click", dialog.close);
  el.querySelector("[data-lb-prev]")!.addEventListener("click", () => goTo(index - 1));
  el.querySelector("[data-lb-next]")!.addEventListener("click", () => goTo(index + 1));

  track.addEventListener("click", (e) => {
    if (innerWidth < 768) return;
    const target = e.target as Element;
    if (target.closest("[data-cmp-handle]")) return;
    if (target.closest("[data-full],[data-cmp]")) toggleZoom();
  });
  track.addEventListener("transitionend", (e) => {
    if (e.target === track && e.propertyName === "transform") { slideAnimating = false; measure(); }
  });

  document.addEventListener("keydown", (e) => {
    if (!dialog.isOpen()) return;
    if (e.key === "ArrowRight") goTo(index + 1);
    else if (e.key === "ArrowLeft") goTo(index - 1);
  });

  el.querySelector("[data-lb-download]")!.addEventListener("click", () => {
    const src = fullImage()?.dataset.src;
    if (!src) return;
    const link = document.createElement("a");
    link.href = src;
    link.download = src.split("/").pop() ?? "image";
    link.click();
  });

  // Touch swipe with an axis lock, so a vertical drag never moves the track.
  let swipe: { x: number; y: number; at: number; dx: number; axis: "x" | "y" | null } | null = null;
  el.addEventListener("touchstart", (e) => {
    swipe = null;
    if (!dialog.isOpen() || el.classList.contains("is-zoomed") || e.touches.length !== 1) return;
    if ((e.target as Element).closest("[data-cmp],button")) return;
    swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now(), dx: 0, axis: null };
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (!swipe || e.touches.length !== 1) return;
    if (e.cancelable) e.preventDefault();
    const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
    if (!swipe.axis) {
      if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK) return;
      swipe.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (swipe.axis === "y") return;
      clearTimeout(wrapTimer);
      slideAnimating = true;
      track.style.opacity = "1";
      track.style.transition = "none";
    }
    if (swipe.axis !== "x") return;
    const atEdge = (index === 0 && dx > 0) || (index === slides.length - 1 && dx < 0);
    swipe.dx = atEdge ? dx * EDGE_DAMP : dx;
    track.style.transform = `translateX(calc(-${index * 100}% + ${swipe.dx}px))`;
  }, { passive: false });
  const endSwipe = () => {
    const s = swipe;
    swipe = null;
    if (s?.axis !== "x") return;
    const fling = Math.abs(s.dx) > FLING_PX && Math.abs(s.dx) / Math.max(1, Date.now() - s.at) > FLING_SPEED;
    if (Math.abs(s.dx) > track.getBoundingClientRect().width * COMMIT || fling) goTo(index + (s.dx < 0 ? 1 : -1));
    else render(true);
  };
  el.addEventListener("touchend", endSwipe, { passive: true });
  el.addEventListener("touchcancel", endSwipe, { passive: true });

  const remeasure = () => { measure(); if (!zoomAnimating) measureZoomed(); };
  addEventListener("resize", remeasure);
  document.addEventListener("fullscreenchange", remeasure);
}
