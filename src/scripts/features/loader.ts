import { emit, state } from "../core/runtime";

// No loading screen (owner decision, 2026-11-09). The overlay element is only used for the short dark dip
// when leaving a page (nav.ts); on arrival the page is revealed at once and its own entrance motion plays.

function reveal() {
  if (state.revealed) return;
  state.revealed = true;
  emit("reveal");
}

/** Kept for nav.ts: clears the overlay's state before a page-exit dip. */
export function resetFade() {
  document.querySelector<HTMLElement>("[data-fade]")?.classList.remove("is-final");
}

export function init() {
  const fade = document.querySelector<HTMLElement>("[data-fade]");
  // A page restored from the back/forward cache keeps whatever overlay was showing when it was left.
  addEventListener("pageshow", (e) => { if (e.persisted) fade?.classList.remove("is-active", "is-exit", "is-away"); });
  fade?.classList.remove("is-active");
  reveal();
}
