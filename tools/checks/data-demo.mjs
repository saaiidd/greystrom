// Spec §12 check 6 (+ the sitemap part of check 5): each owner change is ONE edit in a data file, and the built
// site changes with no component edits. For every case: edit the data file, build to .audit/demo/<case>, look for
// the new value in the built pages (and confirm it is absent from the normal build), then restore the file.
// usage: node tools/checks/data-demo.mjs   (run from the repo root, Node 24)
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const cases = [
  { name: "download-url", file: "src/data/download.ts", from: "1oEFdf141CtDXjTur5jWOVUFEyiscTY49", to: "greystrom-demo-file", expect: [["index.html", "/d/greystrom-demo-file/view"], ["mods/next-gen-traffic/index.html", "/d/greystrom-demo-file/view"], ["llms.txt", "/d/greystrom-demo-file/view"]] },
  { name: "mod-status", file: "src/data/mods.ts", from: '  status: "released",', to: '  status: "in-development",', expect: [["mods/next-gen-traffic/index.html", "mhero--in-development"], ["index.html", "In development"]] }, // markup, not the class name: P1 inlines the CSS into every page
  // F1 (2026-11-11): the creators block shows in production only once BOTH placeholder names are replaced.
  { name: "creator-bio", file: "src/data/creators.ts", from: '{ name: "Creator 1", role: "", bio: undefined, avatar: undefined },\n  { name: "Creator 2", role: "", bio: undefined, avatar: undefined },', to: '{ name: "Demo Creator", role: "", bio: "Demo bio written in data only.", avatar: undefined },\n  { name: "Demo Partner", role: "", bio: undefined, avatar: undefined },', expect: [["about/index.html", "Demo bio written in data only."], ["about/index.html", "Demo Partner"]] },
  { name: "social-link", file: "src/data/socials.ts", from: 'export const socials: Social[] = [];', to: 'export const socials: Social[] = [{ name: "Discord", url: "https://discord.gg/greystrom-demo", icon: "discord" }];', expect: [["index.html", "discord.gg/greystrom-demo"], ["about/index.html", "discord.gg/greystrom-demo"]] },
  { name: "site-url", file: "src/data/site.ts", from: '  siteUrl: "https://greystrom.com",', to: '  siteUrl: "https://example.invalid",', expect: [["sitemap-index.xml", "sitemap-0.xml"], ["robots.txt", "Sitemap: https://example.invalid/sitemap-index.xml"], ["index.html", 'rel="canonical" href="https://example.invalid/"'],
    // S1-S3 (2026-11-11): breadcrumbs, the guide's mod @id and the Mods ItemList switch to absolute URLs with the domain.
    ["guides/index.html", '"item":"https://example.invalid/guides/"'], ["guides/next-gen-traffic/install/index.html", '"@id":"https://example.invalid/mods/next-gen-traffic/#software"']], sitemap: true },
];

const results = [];
const has = (dir, rel, s) => { const p = path.join(dir, rel); return fs.existsSync(p) && fs.readFileSync(p, "utf8").includes(s); };
for (const c of cases) {
  const orig = fs.readFileSync(c.file, "utf8");
  if (!orig.includes(c.from)) { results.push({ case: c.name, pass: false, error: "anchor text not found in " + c.file }); continue; }
  const out = path.join(".audit", "demo", c.name);
  fs.rmSync(out, { recursive: true, force: true });
  try {
    fs.writeFileSync(c.file, orig.replace(c.from, c.to));
    const diff = spawnSync("git", ["diff", "--stat"], { encoding: "utf8" }).stdout.trim();
    const b = spawnSync("npx", ["astro", "build"], { shell: true, encoding: "utf8", env: { ...process.env, GREYSTROM_OUT: out } });
    if (b.status !== 0) throw new Error("build failed: " + (b.stderr || b.stdout).slice(-400));
    const checks = c.expect.map(([rel, s]) => ({ page: rel, value: s, inDemoBuild: has(out, rel, s), inNormalBuild: has("dist", rel, s) }));
    const absent = (c.absentAfter || []).map(([rel, s]) => ({ page: rel, value: s, goneInDemo: !has(out, rel, s), presentInNormal: has("dist", rel, s) }));
    let sitemap = null;
    if (c.sitemap) {
      const xml = fs.readdirSync(out).filter((f) => /^sitemap-\d+\.xml$/.test(f)).map((f) => fs.readFileSync(path.join(out, f), "utf8")).join("");
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
      const pages = [];
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === "index.html") pages.push("/" + path.relative(out, path.dirname(p)).replace(/\\/g, "/").replace(/^\.?$/, "") + (path.dirname(p) === out ? "" : "/")); });
      walk(out);
      const norm = (u) => u.replace(/\/+$/, "") || "/";
      // F3: the noindex thin pages (site.noindexPaths) must be left out; every other page must be in.
      const NOINDEX = ["/tools", "/mods"];
      const missing = pages.map(norm).filter((p) => !NOINDEX.includes(p) && !locs.map(norm).includes(p));
      const noindexListed = locs.map(norm).filter((p) => NOINDEX.includes(p));
      sitemap = { urls: locs.length, pages: pages.length, missingFromSitemap: missing, noindexListed, has404: locs.some((u) => /404/.test(u)) };
    }
    const pass = checks.every((x) => x.inDemoBuild && !x.inNormalBuild) && absent.every((x) => x.goneInDemo && x.presentInNormal) && (!sitemap || (sitemap.missingFromSitemap.length === 0 && sitemap.noindexListed.length === 0 && !sitemap.has404));
    results.push({ case: c.name, file: c.file, edit: { from: c.from, to: c.to }, changedFiles: diff, checks, absent, sitemap, pass });
  } catch (e) {
    results.push({ case: c.name, pass: false, error: String(e.message || e) });
  } finally {
    fs.writeFileSync(c.file, orig);
  }
  console.log(`${results.at(-1).pass ? "PASS" : "FAIL"}  ${c.name}`);
}
const clean = spawnSync("git", ["status", "--porcelain", "src/data"], { encoding: "utf8" }).stdout.trim();
fs.writeFileSync(path.join(".audit", "data-demo.json"), JSON.stringify({ results, dataFilesRestored: clean === "" }, null, 2));
console.log("data files restored:", clean === "" ? "yes" : "NO\n" + clean);
