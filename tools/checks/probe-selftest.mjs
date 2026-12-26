// Probe self-test: plants known defects into a real page and checks that probe.mjs reports each one,
// and that the deliberate exceptions (screen-reader-only text, clipped panels) stay quiet.
// usage: NODE_PATH=.audit/.node/node_modules node tools/checks/probe-selftest.mjs [base]
import { createRequire } from "node:module";
import { probe } from "./probe.mjs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.argv[2] || "http://127.0.0.1:4600";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const p = await b.newPage({ viewport: { width: 1240, height: 800 } });
await p.goto(base + "/about/", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.evaluate(() => {
  const host = document.querySelector("main") || document.body;
  const mk = (html) => { const d = document.createElement("div"); d.innerHTML = html; host.prepend(d.firstElementChild); };
  // 1 real cut-off text: a 120 px box with overflow hidden and a long line
  mk('<div id="t-clip" style="position:relative;z-index:50;width:120px;overflow:hidden;white-space:nowrap;background:#0d1014;color:#e3e8ee;font-size:16px">This sentence is far too long for its box</div>');
  // 2 screen-reader-only text: must NOT count as cut off
  mk('<div id="t-sr" style="position:relative;z-index:50;width:120px;overflow:hidden;background:#0d1014;color:#e3e8ee"><span class="sr-only">A long screen reader only sentence that is wider than the box</span>ok</div>');
  // 3 low contrast: light text on white
  mk('<div id="t-contrast" style="position:relative;z-index:50;background:#ffffff;color:#e3e8ee;font-size:16px;padding:8px">Light on white</div>');
});
await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await p.waitForTimeout(300);
const r = await p.evaluate(probe, { includeFixed: true, header: false, phone: false });
const has = (k, s) => r[k].some((x) => x.includes(s));
const cases = [
  ["cut-off text is reported", has("clipped", "This sentence")],
  ["screen-reader-only text is not reported", !r.clipped.some((x) => x.includes("screen reader") || x.includes("A long"))],
  ["light-on-white contrast is reported", has("contrast", "Light on white")],
];
for (const [name, ok] of cases) console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
await b.close();
process.exit(cases.every(([, ok]) => ok) ? 0 : 1);
