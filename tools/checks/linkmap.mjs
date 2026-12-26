// Link map: every <a> inside each page's <main>, with its anchor text, from the build.
// Fails on a broken internal link (no built page for it) and on vague anchor text ("click here", "here", "read more",
// "this", "link"). Prints the per-page counts so a page that lost its links shows up.
// usage: node tools/checks/linkmap.mjs [dist] [--list]
import fs from "node:fs";
import path from "node:path";
const dist = path.resolve(process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "dist");
const LIST = process.argv.includes("--list");
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
const pages = walk(dist).filter((f) => f.endsWith(".html"));
const rel = (f) => "/" + path.relative(dist, f).replace(/\\/g, "/").replace(/index\.html$/, "");
const exists = (href) => {
  const p = href.split("#")[0];
  if (!p) return true;
  const f = path.join(dist, p, p.endsWith("/") ? "index.html" : "");
  return fs.existsSync(f) && fs.statSync(f).isFile();
};
const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim();
const VAGUE = /^(click here|here|read more|more|this|link|this page)$/i;
const problems = [];
const rows = [];
for (const f of pages) {
  const html = fs.readFileSync(f, "utf8");
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] || "";
  const links = [...main.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ href: m[1], text: strip(m[2]) || "(image/icon)" }));
  const internal = links.filter((l) => l.href.startsWith("/") || l.href.startsWith("#"));
  for (const l of internal) {
    if (l.href.startsWith("/") && !exists(l.href)) problems.push(`${rel(f)}: broken link ${l.href} ("${l.text}")`);
    if (VAGUE.test(l.text.replace(/[→←]/g, "").trim())) problems.push(`${rel(f)}: vague anchor text "${l.text}" -> ${l.href}`);
  }
  rows.push({ page: rel(f), total: links.length, internal: internal.length, links });
}
rows.sort((a, b) => a.page.localeCompare(b.page));
for (const r of rows) {
  console.log(`${String(r.internal).padStart(3)} internal / ${String(r.total).padStart(3)} total  ${r.page}`);
  if (LIST) r.links.forEach((l) => console.log(`        ${l.href}  "${l.text}"`));
}
console.log(`${problems.length ? "FAIL" : "PASS"}  linkmap: ${rows.length} pages, ${rows.reduce((n, r) => n + r.internal, 0)} internal links in <main>`);
problems.forEach((p) => console.log("  " + p));
process.exit(problems.length ? 1 : 0);
