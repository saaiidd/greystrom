// Acceptance check 2 (no hue): every colour in the built site must be grey/steel, except on /404.
// usage: node tools/checks/hue-scan.mjs [distDir]
// A colour passes when max(r,g,b) - min(r,g,b) <= 40 and, when it has any tint (chroma > 8),
// the tint leans blue (b >= r): the steel family. CSS/JS files linked ONLY from 404.html are skipped,
// as is 404.html itself.
import fs from "node:fs";
import path from "node:path";

const dist = path.resolve(process.argv[2] || "dist");
const NAMED_OK = new Set(["black", "white", "transparent", "currentcolor", "inherit", "initial", "none", "unset", "silver", "gray", "grey", "gainsboro", "whitesmoke", "dimgray", "dimgrey", "darkgray", "darkgrey", "lightgray", "lightgrey", "snow"]);
const NAMED_HUE = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "violet", "cyan", "magenta", "lime", "teal", "navy", "maroon", "olive", "aqua", "fuchsia", "gold", "coral", "salmon", "crimson", "indigo", "tomato", "orchid", "plum", "khaki", "tan", "brown", "chocolate", "turquoise", "skyblue", "steelblue", "royalblue", "hotpink", "deeppink"];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function hexToRgb(h) {
  h = h.slice(1);
  if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}

function steel([r, g, b]) {
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  if (chroma <= 8) return true;
  return chroma <= 40 && b >= r && b >= g - 6;
}

function scanText(text, file, bad) {
  // Drop data-URIs' percent-encoded hex (%23 = #) only after decoding, so SVG data URIs are scanned too.
  const t = text.replace(/%23/gi, "#");
  const re = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b|rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)[^)]*\)|hsla?\(\s*([\d.]+)(?:deg)?[ ,]+([\d.]+)%[ ,]+([\d.]+)%[^)]*\)/gi;
  let m;
  while ((m = re.exec(t))) {
    const s = m[0];
    // Skip things that look like hex but are ids/anchors in HTML: require a colour context.
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    let rgb;
    if (s[0] === "#") {
      if (/(href|id|xlink:href|url\()\s*=?\s*["']?$/i.test(before) || /&#$/.test(before) || /[\w-]$/.test(before)) continue;
      rgb = hexToRgb(s);
    } else if (/^rgb/i.test(s)) rgb = [m[1], m[2], m[3]].map(Number);
    else rgb = hslToRgb(Number(m[4]), Number(m[5]), Number(m[6]));
    if (!steel(rgb)) bad.push(`${file}: ${s}  (rgb ${rgb.join(",")})`);
  }
  const named = new RegExp(`(?:color|background(?:-color)?|fill|stroke|border(?:-[a-z]+)?-color|outline-color|stop-color)\\s*[:=]\\s*["']?(${NAMED_HUE.join("|")})\\b`, "gi");
  while ((m = named.exec(t))) bad.push(`${file}: named colour ${m[1]}`);
}

if (!fs.existsSync(dist)) { console.error(`no build at ${dist}`); process.exit(2); }
const files = walk(dist);
const htmls = files.filter((f) => f.endsWith(".html"));
const is404 = (f) => path.basename(f) === "404.html";

// Which assets are referenced by which pages.
const refs = new Map();
for (const h of htmls) {
  const html = fs.readFileSync(h, "utf8");
  for (const m of html.matchAll(/(?:href|src)=["'](\/[^"'#?]+\.(?:css|js|svg))["']/g)) {
    const p = path.join(dist, m[1]);
    if (!refs.has(p)) refs.set(p, new Set());
    refs.get(p).add(h);
  }
}
const only404 = (f) => {
  const r = refs.get(f);
  return r && [...r].every(is404);
};

const bad = [];
let scanned = 0;
for (const f of files) {
  if (!/\.(css|html|svg|js)$/.test(f)) continue;
  if (is404(f) || only404(f)) continue;
  // JS bundles: only scan string-ish colour literals (GSAP/Lenis code has no colours; ours may).
  scanText(fs.readFileSync(f, "utf8"), path.relative(dist, f), bad);
  scanned++;
}

const uniq = [...new Set(bad)];
if (uniq.length) {
  console.log(`HUE SCAN FAIL: ${uniq.length} non-steel colour(s) in ${scanned} files (outside /404)`);
  uniq.slice(0, 200).forEach((b) => console.log("  " + b));
  process.exit(1);
}
console.log(`HUE SCAN PASS: ${scanned} files scanned (CSS/HTML/SVG/JS outside /404), 0 non-steel colours`);
