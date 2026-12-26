import { init as footer } from "../features/footer";
import { init as text } from "../features/text";
import { init as scroll } from "../features/scroll";

// Clips with data-rate keep their speed, and autoplay clips sleep while off screen.
function videos() {
  document.querySelectorAll<HTMLVideoElement>("video[data-rate]").forEach((v) => {
    const rate = parseFloat(v.dataset.rate!) || 1;
    const apply = () => { v.playbackRate = rate; };
    apply();
    ["loadedmetadata", "loadeddata", "canplay", "play", "playing"].forEach((ev) => v.addEventListener(ev, apply));
  });
  const io = new IntersectionObserver((list) => {
    list.forEach(({ target, isIntersecting }) => {
      const v = target as HTMLVideoElement;
      if (isIntersecting) v.play().catch(() => {});
      else v.pause();
    });
  }, { rootMargin: "200px" });
  document.querySelectorAll("video[autoplay]").forEach((v) => io.observe(v));
}

// What every page other than home shares. Pass it to boot(), for example boot([initInner, myPage]).
export function initInner() {
  footer();
  text();
  scroll();
  videos();
}
