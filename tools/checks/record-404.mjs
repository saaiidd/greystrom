// Render the 404 "Lester screen" to video, frame-exact from its own timeline (window.__lesterSeek), at the reference's
// 640x576 and 22 fps, then put it next to the reference MP4.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/record-404.mjs [base] [seconds] [outDir]
import os from "node:os";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright-core");

const [base = "http://127.0.0.1:4600", secs = "6", out = ".audit/lester-video"] = process.argv.slice(2);
const FPS = 22, W = 640, H = 576;
const REF = `${os.homedir()}/Desktop/GREYSTROM_BRAND/website_refs/404_lester/tenor_lester-hack.mp4`;
const frames = path.join(out, "frames");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(frames, { recursive: true });

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.goto(base + "/nowhere?seek=0");
await page.waitForFunction(() => window.__lesterReady === true, null, { timeout: 15000 });
await page.evaluate(() => document.fonts.ready);
const n = Math.round(Number(secs) * FPS);
for (let k = 0; k < n; k++) {
  await page.evaluate((t) => window.__lesterSeek(t), k / FPS);
  await page.screenshot({ path: path.join(frames, `f${String(k).padStart(4, "0")}.png`) });
}
await browser.close();

const ours = path.join(out, "greystrom-404.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(frames, "f%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", ours]);
// Side by side: reference (left, held on its last frame after 2.23 s) | ours (right), same length.
const sbs = path.join(out, "404-reference-vs-greystrom.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", REF, "-i", ours, "-filter_complex",
  `[0:v]scale=${W}:${H},fps=${FPS},tpad=stop_mode=clone:stop_duration=${secs}[a];[1:v]scale=${W}:${H}[b];[a][b]hstack=inputs=2,trim=duration=${secs}[v]`,
  "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", sbs]);
console.log("frames:", n, "->", ours, "and", sbs);
