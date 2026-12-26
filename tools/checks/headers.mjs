// Security headers check (2026-11-11). Static: reads <dist>/_headers and every built page.
//  1. The H1 headers exist with the agreed values (HSTS, nosniff, referrer, frame options, permissions).
//  2. The CSP is still Report-Only (switching it to enforce is a deliberate owner step, not a side effect).
//  3. Every inline <script> in the build (anything executable without a src) has its SHA-256 in script-src,
//     so a change to an inline boot script can never silently start being blocked once the CSP is enforced.
// usage: node tools/checks/headers.mjs [distDir]
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const dist = path.resolve(process.argv[2] || "dist");
const problems = [];
const file = path.join(dist, "_headers");
if (!fs.existsSync(file)) { console.log("FAIL  headers: no _headers file in the build"); process.exit(1); }
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
const headers = new Map();
for (const l of lines) { const m = l.match(/^\s+([A-Za-z-]+):\s*(.+)$/); if (m) headers.set(m[1].toLowerCase(), m[2].trim()); }
if (!lines.some((l) => l.trim() === "/*")) problems.push("no /* rule (headers must apply to every page)");

const EXPECT = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
};
for (const [k, v] of Object.entries(EXPECT)) if (headers.get(k) !== v) problems.push(`${k}: expected "${v}", got "${headers.get(k) ?? "(missing)"}"`);
const pp = headers.get("permissions-policy") || "";
for (const f of ["camera", "microphone", "geolocation"]) if (!new RegExp(`\\b${f}=\\(\\)`).test(pp)) problems.push(`permissions-policy: ${f} not off`);
if (headers.has("content-security-policy")) problems.push("CSP is ENFORCED: H1 says Report-Only until nothing is reported");
const csp = headers.get("content-security-policy-report-only");
if (!csp) problems.push("no Content-Security-Policy-Report-Only");

const scriptSrc = (csp || "").split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src")) || "";
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
let inline = 0;
for (const f of walk(dist).filter((x) => x.endsWith(".html"))) {
  const html = fs.readFileSync(f, "utf8");
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1] || "";
    if (/\bsrc=/.test(attrs) || /type="application\/ld\+json"/.test(attrs)) continue;
    inline++;
    const h = crypto.createHash("sha256").update(m[2], "utf8").digest("base64");
    if (!scriptSrc.includes(`'sha256-${h}'`)) problems.push(`${path.relative(dist, f)}: inline script sha256-${h} not in script-src`);
  }
}
const uniq = [...new Set(problems)];
console.log(`${uniq.length ? "FAIL" : "PASS"}  headers: ${headers.size} headers, CSP report-only, ${inline} inline scripts all hashed`);
uniq.slice(0, 40).forEach((p) => console.log("  " + p));
process.exit(uniq.length ? 1 : 0);
