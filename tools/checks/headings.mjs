// Repeated headings (owner, 2026-11-11: "GALLERY / GALLERY - is having both relevant?"). Lists every small eyebrow
// tag and the heading right under it, on every built page, and fails when they say the same thing.
// usage: node tools/checks/headings.mjs [dist]
import fs from "node:fs";
import path from "node:path";
const dist = process.argv[2] || "dist";
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") && files.push(p); } })(dist);
const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const pairs = new Map();
const re = /class="tag[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span|h2|p)>[\s\S]{0,400}?<h([1-3])[^>]*>([\s\S]*?)<\/h\2>/g;
for (const f of files) {
  const html = fs.readFileSync(f, "utf8");
  for (const m of html.matchAll(re)) {
    const k = `${strip(m[1])} | ${strip(m[3])}`;
    if (!pairs.has(k)) pairs.set(k, new Set());
    pairs.get(k).add("/" + path.relative(dist, f).split(path.sep).join("/").replace(/index\.html$/, ""));
  }
}
let same = 0;
for (const [k, where] of pairs) {
  const [a, b] = k.split(" | ");
  const dup = a === b;
  if (dup) same++;
  console.log(`${dup ? "SAME" : "ok  "}  ${k}   ${[...where].slice(0, 3).join(" ")}${where.size > 3 ? ` +${where.size - 3}` : ""}`);
}
console.log(same ? `FAIL  headings: ${same} eyebrow/heading pairs say the same thing` : "PASS  headings: no repeated eyebrow/heading pairs");
process.exit(same ? 1 : 0);
