// Shared in-page layout probe for qa.mjs (static snapshots) and states.mjs (after every interaction).
// It runs inside the page via page.evaluate, so it must stay self-contained: no imports, no outer variables.
// ---------------- in-page probes ----------------
export function probe(opts) {
  const { includeFixed, header, phone, scopeSel, floating } = opts;
  const out = { covered: [], overlap: [], clipped: [], imgfill: [], tap: [], doubled: [], floating: [], contrast: [], sideways: null, header: [] };
  // Boxes that clip on purpose: animation masks, the Statement's 3x3 tile grid (scaled into view by scroll), decorative panels.
  const MASKS = ".word-mask,.wordmark__mask,.footer__wm-mask,.art__mask,.brand-mask,.line-mask,.feat-line,.line-reveal__line,.footer__line,.sr-only,.slides,.slide,.art,.classified";
  const vis = (el) => {
    let op = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || s.contentVisibility === "hidden") return false;
      op *= parseFloat(s.opacity);
      if (op < 0.05) return false;
      if (!includeFixed && (s.position === "fixed" || s.position === "sticky" && e.closest(".nav"))) return false;
      if (e.classList.contains("sr-only")) return false;
    }
    // A closed <details> hides everything but its <summary>.
    const d = el.closest("details:not([open])");
    if (d && !el.closest("summary")) return false;
    return true;
  };
  // Is the rect actually painted, i.e. not clipped away by an overflow:hidden/clip ancestor?
  const unclipped = (el, b) => {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (!/hidden|clip/.test(cs.overflowX + cs.overflowY)) continue;
      const c = e.getBoundingClientRect();
      if (b.right <= c.left + 1 || b.left >= c.right - 1 || b.bottom <= c.top + 1 || b.top >= c.bottom - 1) return false;
    }
    return true;
  };
  const inView = (b) => b.width >= 2 && b.height >= 2 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
  const label = (el) => `${el.tagName.toLowerCase()}${el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : ""} "${(el.textContent || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 26)}"`;
  const scope = (scopeSel && document.querySelector(scopeSel)) || (header ? document.querySelector("#site-nav") : document.body);

  // text line boxes
  const lines = [];
  const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript,title,svg") || !vis(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (inView(b) && unclipped(el, b)) lines.push({ el, b });
  }
  const wm = [...scope.querySelectorAll(".wordmark__letter,.footer__wm-letter,.nav__icon,.nav__mark")].filter((e) => vis(e)).map((el) => ({ el, b: el.getBoundingClientRect() })).filter((x) => inView(x.b));

  // B1 covered text (centre hit-test)
  for (const { el, b } of lines) {
    const x = Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2));
    const top = document.elementFromPoint(x, y);
    if (!top || top === el || el.contains(top) || top.contains(el)) continue;
    // Pointer-transparent overlays (grain, scrims) don't hide text visually unless opaque; check the stack instead.
    const stack = document.elementsFromPoint(x, y);
    const idx = stack.findIndex((s) => s === el || el.contains(s) || s.contains(el));
    const above = stack.slice(0, idx < 0 ? stack.length : idx).filter((s) => {
      if (s.closest(".cursor-blob,.cursor-dot,.cursor-arrow,.zoomcur,.progress,.scroll-arrow")) return false;
      if (!includeFixed && s.closest(".nav,.fade")) return false;
      const cs = getComputedStyle(s);
      const opaqueBg = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && !/, 0\)$/.test(cs.backgroundColor) && parseFloat(cs.opacity) > 0.5;
      const hasText = [...s.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      const media = /^(IMG|VIDEO|PICTURE|CANVAS)$/.test(s.tagName);
      return (opaqueBg || hasText || media) && vis(s);
    });
    // The footer slides up from behind the page (the reference site's reveal): page content over footer text mid-scroll is the effect.
    if (above.length && el.closest(".footer-wrap, footer") && !above[0].closest(".footer-wrap, footer")) continue;
    if (above.length) out.covered.push(`${label(el)} covered by ${label(above[0])}`);
  }
  // B2 overlapping text / wordmark
  const items = [...lines.map((l) => ({ ...l, k: "t" })), ...wm.map((w) => ({ ...w, k: "w" }))];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const A = items[i], B = items[j];
    if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
    if (A.k === "w" && B.k === "w") continue; // letters of one wordmark touch by design
    const w = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left), h = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
    if (w > 2 && h > 2) out.overlap.push(`${label(A.el)} × ${label(B.el)} (${Math.round(w)}×${Math.round(h)})`);
  }
  // B3 clipped text
  for (const el of scope.querySelectorAll("*")) {
    if (el.closest(MASKS) || !vis(el)) continue;
    if (el.querySelector(".art,.classified")) continue;
    const cs = getComputedStyle(el);
    if (!/hidden|clip/.test(cs.overflowX + cs.overflowY) || !el.textContent.trim()) continue;
    if (el.querySelector("img,picture,video,canvas,svg") && !(el.innerText || "").trim()) continue;
    const b = el.getBoundingClientRect();
    if (!inView(b)) continue;
    const dx = el.scrollWidth - el.clientWidth, dy = el.scrollHeight - el.clientHeight;
    if ((dx > 2 && /hidden|clip/.test(cs.overflowX)) || (dy > 2 && /hidden|clip/.test(cs.overflowY))) {
      // Only flag when real text runs past the box (not just a transformed decoration).
      const tb = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      const tw2 = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = tw2.nextNode(); n; n = tw2.nextNode()) {
        if (!n.textContent.trim() || n.parentElement?.closest(".sr-only") || !vis(n.parentElement)) continue;
        const rr = document.createRange(); rr.selectNodeContents(n);
        for (const x of rr.getClientRects()) { if (x.width < 1) continue; tb.left = Math.min(tb.left, x.left); tb.top = Math.min(tb.top, x.top); tb.right = Math.max(tb.right, x.right); tb.bottom = Math.max(tb.bottom, x.bottom); }
      }
      if (tb.right === -Infinity) continue;
      if (tb.right > b.right + 2 || tb.bottom > b.bottom + 2 || tb.left < b.left - 2) out.clipped.push(`${label(el)} text runs ${Math.round(Math.max(tb.right - b.right, tb.bottom - b.bottom, b.left - tb.left))} px past its box`);
    }
  }
  // B4 image fill
  for (const img of scope.querySelectorAll("img")) {
    if (!vis(img)) continue;
    const fit = getComputedStyle(img).objectFit;
    if (fit !== "cover" && fit !== "contain") continue;
    // The lightbox letterboxes each screenshot inside its frame on purpose (reference spec 3.1: 7rem gutter); not a fill bug.
    if (img.closest("[data-lb]")) continue;
    const box = (img.parentElement.tagName === "PICTURE" ? img.parentElement.parentElement : img.parentElement);
    const a = img.getBoundingClientRect(), c = box.getBoundingClientRect();
    if (!inView(a)) continue;
    const pad = (s) => parseFloat(getComputedStyle(box)[s]) || 0;
    const innerW = c.width - pad("borderLeftWidth") - pad("borderRightWidth"), innerH = c.height - pad("borderTopWidth") - pad("borderBottomWidth");
    if (innerH > 8 && (a.height < innerH - 2 || a.width < innerW - 2)) out.imgfill.push(`${label(img)} ${Math.round(a.width)}×${Math.round(a.height)} in ${Math.round(innerW)}×${Math.round(innerH)} box ${label(box)}`);
  }
  // B5 tap targets (phones)
  if (phone) for (const el of scope.querySelectorAll("a[href],button,[role=button],summary,input,select")) {
    if (!vis(el)) continue;
    const b = el.getBoundingClientRect();
    if (!inView(b)) continue;
    const inline = getComputedStyle(el).display === "inline" && el.closest("p,li,td,dd");
    if (inline) continue;
    // A larger hit area from ::after counts (the rebuild's burger does this), and from ::before (U1, 2026-11-11:
    // brand.css grows small links' hit areas with an invisible ::before). touch-targets.mjs measures the real area.
    const after = getComputedStyle(el, "::after"), before = getComputedStyle(el, "::before");
    const hitW = Math.max(b.width, parseFloat(after.width) || 0, parseFloat(before.width) || 0), hitH = Math.max(b.height, parseFloat(after.height) || 0, parseFloat(before.height) || 0);
    if (hitW < 24 || hitH < 24) out.tap.push(`${label(el)} ${Math.round(hitW)}×${Math.round(hitH)}`);
  }
  // B7 doubled graphics: identical top-level SVGs (same markup) or images (same source) whose boxes overlap.
  // Two copies of one picture drawn on top of each other read as a squashed or blurred graphic.
  {
    const gfx = [...scope.querySelectorAll("svg, img")].filter((e) => !(e.tagName.toLowerCase() === "svg" && e.parentElement?.closest("svg")) && !e.closest(".cursor-arrow") && vis(e))
      .map((el) => ({ el, b: el.getBoundingClientRect(), key: el.tagName === "IMG" ? "img:" + (el.currentSrc || el.src) : "svg:" + el.innerHTML }))
      .filter((g) => inView(g.b) && unclipped(g.el, g.b));
    for (let i = 0; i < gfx.length; i++) for (let j = i + 1; j < gfx.length; j++) {
      const A = gfx[i], B = gfx[j];
      if (A.key !== B.key) continue;
      const w = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left), h = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
      if (w <= 0 || h <= 0) continue;
      const small = Math.min(A.b.width * A.b.height, B.b.width * B.b.height);
      if (w * h > 0.25 * small) out.doubled.push(`${label(A.el.parentElement)} drawn twice: copies ${Math.round(A.b.left)},${Math.round(A.b.top)} and ${Math.round(B.b.left)},${Math.round(B.b.top)}`);
    }
  }
  // B8 floating header: once the page is scrolled, a visible nav part (logo, links, Join) must sit on the nav bar,
  // never alone over page content (owner 2026-11-10: the logo floated over the devlog chips).
  if (floating && scrollY > 40) {
    const nav = document.querySelector("#site-nav"), bg = document.querySelector(".nav__bg");
    let bgOp = 0;
    if (bg) { bgOp = 1; for (let e = bg; e && e !== document.documentElement; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") { bgOp = 0; break; } bgOp *= parseFloat(cs.opacity); } }
    const bgBox = bg?.getBoundingClientRect();
    for (const el of document.querySelectorAll(".nav__brand, .nav__menu a, .mods-nav__trigger, .nav__join, .nav__burger")) {
      let op = 1, hidden = false;
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") { hidden = true; break; } op *= parseFloat(cs.opacity); }
      if (hidden || op < 0.15) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.bottom < 0) continue;
      if (bgOp > 0.5 && bgBox && bgBox.top <= b.top + 1 && bgBox.bottom >= b.bottom - 1) continue;
      const x = Math.min(innerWidth - 1, b.left + b.width / 2), y = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2));
      const under = document.elementsFromPoint(x, y).find((u) => !nav.contains(u) && !u.closest(".cursor-blob,.cursor-dot,.cursor-arrow,.fade,.progress") && u !== document.body && u !== document.documentElement);
      if (!under) continue;
      const cs = getComputedStyle(under);
      const content = [...under.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || /^(IMG|VIDEO|PICTURE|CANVAS|A|BUTTON)$/.test(under.tagName) || (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && under.closest("main"));
      if (content) out.floating.push(`${label(el)} over ${label(under)} with no nav bar behind it (bar opacity ${bgOp.toFixed(2)})`);
    }
  }
  // B9 contrast (owner 2026-11-10: the outline badge sat on a white box, light on white). WCAG AA: 4.5:1, or 3:1 for
  // large text (>= 24 px, or >= 18.66 px bold). Measured against the solid colours actually behind the text, with
  // every ancestor's opacity and translucent background blended in. Text over a background image or a photo layer is
  // skipped (a script can't sample a picture reliably); Lighthouse covers those spots on Home and the NGT page.
  {
    const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const seen = new Set();
    for (const { el } of lines) {
      if (seen.has(el)) continue; seen.add(el);
      if (el.closest(".pending, .draft-note, [aria-hidden=true], .classified")) continue;
      // Background stack: walk up to the first opaque colour; give up on images/gradients and on media layers.
      const stack = []; let unknown = false, opacity = 1;
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        opacity *= parseFloat(cs.opacity);
        if (cs.backgroundImage !== "none" && e !== document.documentElement) { unknown = true; break; }
        const bg = rgba(cs.backgroundColor);
        if (bg && bg.a > 0) { stack.push(bg); if (bg.a >= 0.99) break; }
        if (e.matches(".mhero, .hero, .featured, .art, .media, .slides, picture, figure, [data-cmp]")) { unknown = true; break; }
      }
      if (unknown) continue;
      let bg = { r: 13, g: 16, b: 20, a: 1 }; // --c-bg if nothing opaque was found
      for (let i = stack.length - 1; i >= 0; i--) bg = over(stack[i], bg);
      const cs = getComputedStyle(el);
      const fg0 = rgba(cs.color); if (!fg0) continue;
      const fg = over({ ...fg0, a: fg0.a * opacity }, bg);
      const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const px = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700;
      const need = px >= 24 || (bold && px >= 18.66) ? 3 : 4.5;
      if (ratio < need) out.contrast.push(`${label(el)} ${ratio.toFixed(2)}:1 (needs ${need}:1) text ${cs.color} on ${`rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`}`);
    }
  }
  // B6 sideways scroll
  if (document.documentElement.scrollWidth > innerWidth) out.sideways = `${document.documentElement.scrollWidth} > ${innerWidth}`;
  // A header: parts past the edges + nav items not hit-testable
  if (header) {
    for (const el of scope.querySelectorAll(".nav__brand, .nav__menu a, .mods-nav__trigger, .nav__join, .nav__burger")) {
      if (!vis(el)) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 1) continue;
      if (b.left < -1 || b.right > innerWidth + 1) out.header.push(`${label(el)} past the edge (${Math.round(b.left)}..${Math.round(b.right)})`);
      const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)));
      if (top && !(top === el || el.contains(top) || top.contains(el))) out.header.push(`${label(el)} covered by ${label(top)}`);
    }
  }
  for (const k of ["covered", "overlap", "clipped", "imgfill", "tap", "doubled", "floating", "contrast", "header"]) out[k] = [...new Set(out[k])];
  return out;
}

