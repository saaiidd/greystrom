// Puts a base path in front of every root-relative URL of a finished build, for hosting in a subfolder
// (https://<user>.github.io/<repo>/). With an empty base path (custom domain) it changes nothing.
// usage: node tools/base-path.mjs <build dir> </base or empty>
import fs from "node:fs";
import path from "node:path";
const [dir, raw = ""] = process.argv.slice(2);
const base = raw.replace(/\/+$/, "");
if (!dir || !fs.existsSync(path.join(dir, "index.html"))) { console.error("base-path: no build in " + dir); process.exit(1); }
if (!base) { console.log("base-path: site is at the root, nothing to change"); process.exit(0); }
if (!/^\/[\w.-]+(\/[\w.-]+)*$/.test(base)) { console.error(`base-path: "${base}" is not a path like /repo`); process.exit(1); }

// Only names that exist at the top of the build are touched, so other text with a slash stays as it is.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = fs.readdirSync(dir).map(esc).join("|");
const urls = new RegExp(`(^|["'\`(=,\\s])/(${names})(?=[/"'\`)\\s,#?<]|$)`, "gm");
const home = /(href=|"(?:url|@id|item)":)"\/(?=["#])/g;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
let files = 0, count = 0;
for (const f of walk(dir).filter((x) => /\.(html|css|js|txt|xml|webmanifest)$/.test(x))) {
  const text = fs.readFileSync(f, "utf8");
  if (text.includes(base + "/_astro/")) { console.error(`base-path: ${f} already has ${base}`); process.exit(1); }
  const out = text.replace(urls, (_, a, n) => (count++, `${a}${base}/${n}`)).replace(home, (_, a) => (count++, `${a}"${base}/`));
  if (out !== text) { fs.writeFileSync(f, out); files++; }
}
console.log(`base-path: ${count} URLs in ${files} files now start with ${base}`);
