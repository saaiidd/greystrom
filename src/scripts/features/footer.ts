import { gsap, ScrollTrigger, SplitText, isMobile, reducedMotion } from "../core/runtime";

function parallax(wrap: HTMLElement) {
  const tl = gsap.timeline({ scrollTrigger: { trigger: wrap, start: "clamp(top bottom)", end: "clamp(top top)", scrub: true } });
  tl.from("[data-footer-inner]", { yPercent: -25, ease: "linear" });
  tl.from("[data-footer-dark]", { opacity: 0.5, ease: "linear" }, "<");

  // Scrub can stop just short of the end on a fast fling, leaving the footer offset.
  const atBottom = () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const finish = () => {
    ScrollTrigger.update();
    if (atBottom()) tl.progress(1);
  };
  for (const ev of ["scroll", "scrollend", "touchend", "touchcancel", "pointerup", "resize"]) addEventListener(ev, finish, { passive: true });
}

function headingReveal(el: HTMLElement) {
  let split: SplitText | null = null;
  let tween: gsap.core.Tween | null = null;
  const text = el.textContent!.trim();
  const build = () => {
    tween?.scrollTrigger?.kill();
    tween?.kill();
    split?.revert();
    el.textContent = text;
    split = new SplitText(el, { type: "lines", linesClass: "footer__line" });
    tween = gsap.fromTo(split.lines, { clipPath: "inset(-14% -2% 100% -2%)" }, {
      clipPath: "inset(-14% -2% -29% -2%)", duration: 0.9, ease: "power2.out", stagger: 0.11, immediateRender: true,
      scrollTrigger: { trigger: el, start: "top 90%", invalidateOnRefresh: true, ...(isMobile() ? { once: true } : { toggleActions: "play none none reverse" }) },
    });
    ScrollTrigger.refresh();
  };
  document.fonts.ready.then(() => setTimeout(build, 140));
  let width = innerWidth;
  let timer = 0;
  addEventListener("resize", () => {
    if (innerWidth === width) return;
    width = innerWidth;
    clearTimeout(timer);
    timer = window.setTimeout(build, 220);
  });
}

function copyEmail() {
  let toast: HTMLElement | null = null;
  let timer = 0;
  const show = (msg: string) => {
    toast ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "copy-toast" }));
    toast.textContent = msg;
    toast.classList.remove("is-show");
    void toast.offsetWidth;
    toast.classList.add("is-show");
    clearTimeout(timer);
    timer = window.setTimeout(() => toast!.classList.remove("is-show"), 2200);
  };
  document.querySelectorAll<HTMLElement>("[data-copy-email]").forEach((el) => {
    const email = el.dataset.copyEmail!;
    el.addEventListener("click", (e) => {
      e.preventDefault();
      navigator.clipboard.writeText(email).then(() => show("Email copied to clipboard"), () => show(email));
    });
  });
}

export function init() {
  copyEmail();
  const wrap = document.querySelector<HTMLElement>("[data-footer]");
  if (!wrap) return;
  // Reduced motion: no parallax (spec 5.2); the footer sits in its final position.
  if (!reducedMotion()) parallax(wrap);
  const heading = wrap.querySelector<HTMLElement>("[data-footer-heading]");
  if (heading && !reducedMotion()) headingReveal(heading);
}
