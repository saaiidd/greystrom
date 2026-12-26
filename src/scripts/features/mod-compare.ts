const DRAG_THRESHOLD = 4, ARROW_STEP = 2, PAGE_STEP = 10, HOLD_FALLBACK = 8000;
const html = document.documentElement;

function setSplit(cmp: HTMLElement, handle: HTMLElement, percent: number) {
  const value = Math.max(0, Math.min(100, percent));
  cmp.style.setProperty("--cmp", `${value.toFixed(3)}%`);
  handle.setAttribute("aria-valuenow", String(Math.round(value)));
}

function bindDrag(cmp: HTMLElement, handle: HTMLElement, onMoved: () => void) {
  let pointer: number | null = null, startX = 0, dragging = false;
  const fromPointer = (x: number) => {
    const r = cmp.getBoundingClientRect();
    if (r.width) setSplit(cmp, handle, ((x - r.left) / r.width) * 100);
  };
  const begin = (id: number) => {
    dragging = true;
    cmp.setPointerCapture(id);
    cmp.classList.add("is-dragging");
    html.classList.add("cmp-drag");
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    dragging = false;
    cmp.classList.remove("is-dragging");
    html.classList.remove("cmp-drag");
  };
  cmp.addEventListener("dragstart", (e) => e.preventDefault());
  cmp.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    pointer = e.pointerId;
    startX = e.clientX;
    dragging = false;
    if ((e.target as Element).closest("[data-cmp-handle]")) {
      begin(e.pointerId);
      fromPointer(e.clientX);
      e.preventDefault();
    }
  });
  cmp.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointer) return;
    if (!dragging) {
      if (Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return;
      begin(e.pointerId);
    }
    onMoved();
    fromPointer(e.clientX);
  });
  cmp.addEventListener("pointerup", end);
  cmp.addEventListener("pointercancel", end);
}

function bindKeys(cmp: HTMLElement, handle: HTMLElement) {
  const steps: Record<string, (now: number) => number> = {
    ArrowLeft: (now) => now - ARROW_STEP,
    ArrowDown: (now) => now - ARROW_STEP,
    ArrowRight: (now) => now + ARROW_STEP,
    ArrowUp: (now) => now + ARROW_STEP,
    PageDown: (now) => now - PAGE_STEP,
    PageUp: (now) => now + PAGE_STEP,
    Home: () => 0,
    End: () => 100,
  };
  handle.addEventListener("keydown", (e) => {
    const step = steps[e.key];
    if (!step) return;
    // Arrow keys would otherwise also change slide.
    e.preventDefault();
    e.stopPropagation();
    setSplit(cmp, handle, step(Number(handle.getAttribute("aria-valuenow"))));
  });
}

// The pair stays hidden until both sides can show, so the slider never reveals an empty half.
function bindLoading(cmp: HTMLElement) {
  const after = cmp.querySelector<HTMLImageElement>("[data-full]");
  const before = cmp.querySelector<HTMLImageElement>("[data-cmp-src]");
  if (!after || !before) return;
  const slide = cmp.closest("[data-lb-slide]");
  const ready = () => {
    cmp.classList.remove("is-hold");
    slide?.classList.add("is-loaded");
  };
  const loadBefore = () => {
    if (before.getAttribute("src")) return;
    const settled = () => {
      if (before.complete && after.complete && after.naturalWidth) ready();
    };
    before.addEventListener("load", settled, { once: true });
    before.addEventListener("error", ready, { once: true });
    after.addEventListener("load", settled);
    before.src = before.dataset.cmpSrc!;
    setTimeout(ready, HOLD_FALLBACK);
  };
  if (after.getAttribute("src")) loadBefore();
  else new MutationObserver((_, watcher) => {
    if (!after.getAttribute("src")) return;
    watcher.disconnect();
    loadBefore();
  }).observe(after, { attributes: true, attributeFilter: ["src"] });
}

export function init() {
  const cmps = [...document.querySelectorAll<HTMLElement>("[data-cmp]")];
  if (!cmps.length) return;
  let moved = false;
  cmps.forEach((cmp) => {
    const handle = cmp.querySelector<HTMLElement>("[data-cmp-handle]")!;
    bindDrag(cmp, handle, () => { moved = true; });
    bindKeys(cmp, handle);
    bindLoading(cmp);
  });

  const clearDrag = () => {
    html.classList.remove("cmp-drag");
    cmps.forEach((cmp) => cmp.classList.remove("is-dragging"));
  };
  addEventListener("pointerup", clearDrag);
  addEventListener("blur", clearDrag);

  // The click that ends a drag must not also toggle zoom.
  document.querySelector("[data-lb-track]")?.addEventListener("click", (e) => {
    if (!moved || !(e.target as Element).closest("[data-cmp]")) return;
    moved = false;
    e.stopPropagation();
  }, true);
}
