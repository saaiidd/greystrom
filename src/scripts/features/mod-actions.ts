import { pageDialog } from "./mod-dialog";

const TRAILER_SRC_DELAY = 180, TRAILER_CLOSE = 500, MODAL_CLOSE = 500, COMMUNITY_DELAY = 650;

function initTrailer() {
  const el = document.querySelector<HTMLDialogElement>("[data-mod-trailer]");
  const video = el?.querySelector<HTMLVideoElement>("[data-trailer-video]");
  const opener = document.querySelector<HTMLElement>("[data-trailer-open]");
  if (!el || !video || !opener) return;
  let timer = 0;

  const dialog = pageDialog(el, {
    closeMs: TRAILER_CLOSE,
    focus: () => el.querySelector<HTMLElement>("[data-trailer-close]"),
    onClose: () => {
      clearTimeout(timer);
      video.pause();
      video.removeAttribute("src");
      video.load();
    },
  });

  const open = () => {
    dialog.open();
    timer = window.setTimeout(() => {
      video.src = el.dataset.src!;
      // A page opened by link has no user gesture, so sound may be refused.
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    }, TRAILER_SRC_DELAY);
  };

  opener.addEventListener("click", open);
  el.querySelector("[data-trailer-close]")?.addEventListener("click", dialog.close);

  // The native controls need the real pointer, as an embedded player would.
  const frame = el.querySelector(".trailer__frame")!;
  frame.addEventListener("mouseenter", () => document.documentElement.classList.add("frame-cursor"));
  frame.addEventListener("mouseleave", () => document.documentElement.classList.remove("frame-cursor"));

  if (new URLSearchParams(location.search).get("trailer") === "play") open();
}

function initDownload() {
  const el = document.querySelector<HTMLDialogElement>("[data-mod-modal]");
  if (!el) return;
  const mirror = el.dataset.modModal === "mirror";
  const dialog = pageDialog(el, {
    closeMs: MODAL_CLOSE,
    focus: () => el.querySelector<HTMLElement>(mirror ? "[data-mirror-opt]" : ".mmodal__cta"),
  });
  el.querySelector("[data-modal-close]")?.addEventListener("click", dialog.close);

  // Hosts are placeholders, so these stay on the page until real ones are set.
  el.querySelectorAll<HTMLAnchorElement>('[data-mirror-opt][href="#"]').forEach((option) => {
    option.addEventListener("click", (e) => e.preventDefault());
  });

  document.querySelector("[data-dl-modal]")?.addEventListener("click", dialog.open);
  document.querySelector<HTMLAnchorElement>("[data-dl-direct]")?.addEventListener("click", (e) => {
    if ((e.currentTarget as HTMLAnchorElement).getAttribute("href") === "#") e.preventDefault();
    setTimeout(dialog.open, COMMUNITY_DELAY);
  });
}

export function init() {
  initTrailer();
  initDownload();
}
