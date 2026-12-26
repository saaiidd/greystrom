import { lockScroll, unlockScroll } from "../core/runtime";

type Options = {
  closeMs: number;
  focus?: () => HTMLElement | null | undefined;
  onClose?: () => void;
};

export type PageDialog = { open: () => void; close: () => void; isOpen: () => boolean };

const FOCUS_DELAY = 90;

// show() instead of showModal(): the top layer would cover the custom cursor. Making the page inert gives the same focus containment.
export function pageDialog(el: HTMLDialogElement, { closeMs, focus, onClose }: Options): PageDialog {
  const page = document.querySelector<HTMLElement>(".site");
  let active = false, last: HTMLElement | null = null, closing = 0, focusing = 0;

  const open = () => {
    if (active) return;
    active = true;
    clearTimeout(closing);
    last = document.activeElement as HTMLElement | null;
    if (!el.open) {
      el.show();
      lockScroll();
    }
    if (page) page.inert = true;
    void el.offsetWidth;
    el.classList.add("is-open");
    focusing = window.setTimeout(() => focus?.()?.focus(), FOCUS_DELAY);
  };

  const close = () => {
    if (!active) return;
    active = false;
    clearTimeout(focusing);
    el.classList.remove("is-open");
    onClose?.();
    if (page) page.inert = false;
    last?.focus?.({ preventScroll: true });
    closing = window.setTimeout(() => {
      el.close();
      unlockScroll();
    }, closeMs);
  };

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && active) close();
  });

  return { open, close, isOpen: () => active };
}
