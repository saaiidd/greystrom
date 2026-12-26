// Builds the fixture for touch-media.mjs into .audit/fixture-dist: the NGT entry temporarily gets one before/after
// pair and three gallery tiles, all using the NGT key image (a real mod screenshot). The data file is restored from
// git afterwards, whatever happens. Nothing here ships.
// usage: node tools/checks/touch-media-build.mjs   (Node 24, from the repo root)
import fs from "node:fs";
import { spawnSync } from "node:child_process";
const file = "src/data/mods.ts";
const orig = fs.readFileSync(file, "utf8");
const eol = orig.includes("\r\n") ? "\r\n" : "\n"; // the checkout may use Windows line endings
const from = `  compare: [],${eol}  gallery: [],${eol}`;
if (orig.indexOf(from) < 0) { console.error("NGT compare/gallery not empty or not found; the fixture is not needed"); process.exit(2); }
const to = `  compare: [{ before: ngtHero, after: ngtHero, caption: "fixture" }],${eol}  gallery: [ngtHero, ngtHero, ngtHero],${eol}`;
try {
  fs.writeFileSync(file, orig.replace(from, to)); // first occurrence = the NGT entry
  const r = spawnSync(process.execPath, ["node_modules/astro/bin/astro.mjs", "build"], { env: { ...process.env, GREYSTROM_OUT: "./.audit/fixture-dist" }, encoding: "utf8" });
  console.log(/Complete!/.test(r.stdout + r.stderr) ? "fixture build: .audit/fixture-dist" : (r.stdout + r.stderr).slice(-2000));
} finally {
  fs.writeFileSync(file, orig);
  const st = spawnSync("git", ["status", "--short", file], { encoding: "utf8" }).stdout.trim();
  console.log(st ? `WARNING: ${file} still differs from git` : `${file} restored`);
}
