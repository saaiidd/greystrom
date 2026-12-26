// Tells Bing and the other IndexNow search engines which pages a publish added, changed or removed.
// The key is the name and the content of public/<32 hex>.txt. It is public by design: it only proves we own the site.
// usage: node tools/indexnow.mjs changed <build dir> [--all]   before publishing: compares the build with the live site
//        node tools/indexnow.mjs send <url> <url> ...          after publishing: sends those addresses
import fs from "node:fs";
import path from "node:path";

const ENDPOINT = process.env.INDEXNOW_ENDPOINT || "https://api.indexnow.org/indexnow";
const die = (m) => { console.log(`::warning title=IndexNow::${m}`); process.exit(1); };
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const get = (u) => fetch(u, { signal: AbortSignal.timeout(20000), headers: { "cache-control": "no-cache" } });

const site = (fs.readFileSync("src/data/site.ts", "utf8").match(/^\s*siteUrl:\s*"([^"]+)"/m) || [])[1];
if (!site) die("siteUrl is not set in src/data/site.ts");
const keys = fs.readdirSync("public").filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (keys.length !== 1) die(`expected one key file in public/, found ${keys.length}`);
const key = keys[0].slice(0, -4);
if (fs.readFileSync(path.join("public", keys[0]), "utf8").trim() !== key) die("the key file does not contain its own name");

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
// What a reader or a search engine sees: text, links, images, descriptions and structured data. Styling, scripts and
// build dates are left out, so a change to only those does not report every page.
const content = (html) => {
  const h = html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, "")
    .replace(/<link[^>]+rel="(?:stylesheet|modulepreload|preload)"[^>]*>/g, "")
    .replace(/"dateModified":"[^"]*",?/g, "");
  const attrs = [...h.matchAll(/\s(?:href|src|alt|content)="([^"]*)"/g)].map((m) => m[1]);
  return attrs.join("\n") + "\n" + h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
};

const [mode, ...args] = process.argv.slice(2);
if (mode === "changed") {
  const dir = args[0];
  if (!dir || !fs.existsSync(path.join(dir, "sitemap-0.xml"))) die(`no build with a sitemap in ${dir}`);
  const now = locs(fs.readFileSync(path.join(dir, "sitemap-0.xml"), "utf8"));
  let urls = now;
  if (!args.includes("--all")) {
    const diff = await Promise.all(now.map(async (u) => {
      const live = await get(u);
      if (live.status === 404) return u;
      if (!live.ok) throw new Error(`${u} answered ${live.status}`);
      const file = path.join(dir, new URL(u).pathname, "index.html");
      return content(await live.text()) === content(fs.readFileSync(file, "utf8")) ? null : u;
    })).catch((e) => die(`could not compare with the live site: ${e.message}`));
    const old = await get(`${site}/sitemap-0.xml`);
    const removed = old.ok ? locs(await old.text()).filter((u) => !now.includes(u)) : [];
    urls = [...diff.filter(Boolean), ...removed];
  }
  console.log(`indexnow: ${urls.length} of ${now.length} pages to report\n${urls.join("\n")}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `urls=${urls.join(" ")}\n`);
} else if (mode === "send") {
  const bad = args.filter((u) => !u.startsWith(site + "/"));
  if (!args.length || bad.length) die(bad.length ? `not our address: ${bad[0]}` : "no addresses given");
  const keyLocation = `${site}/${key}.txt`;
  // A new key file can take a moment to appear after a publish, and the search engines check it.
  for (let i = 1; ; i++) {
    const r = await get(keyLocation).catch(() => null);
    if (r?.ok && (await r.text()).trim() === key) break;
    if (i === 12) die(`${keyLocation} is not online`);
    await wait(10);
  }
  const body = JSON.stringify({ host: new URL(site).host, key, keyLocation, urlList: args });
  for (let i = 1; ; i++) {
    const r = await fetch(ENDPOINT, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body, signal: AbortSignal.timeout(20000) }).catch((e) => ({ status: e.message }));
    if (r.status === 200 || r.status === 202) { console.log(`indexnow: ${args.length} addresses accepted (${r.status})`); break; }
    if (i === 3 || [400, 403, 422].includes(r.status)) die(`refused with ${r.status}`);
    await wait(15);
  }
} else die("use: changed <build dir> [--all]  or  send <url> ...");
