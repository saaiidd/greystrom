// Spec §12 check 5 (static part): unique titles + descriptions, JSON-LD parses and carries the properties Google's
// rich-result docs require for each type, and our own domain written only in src/data/site.ts (siteUrl).
// The sitemap part runs in data-demo.mjs (case site-url).
// usage: node tools/checks/seo.mjs [distDir]
import fs from "node:fs";
import path from "node:path";

const dist = path.resolve(process.argv[2] || "dist");
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
const pages = walk(dist).filter((f) => f.endsWith(".html"));
const rel = (f) => "/" + path.relative(dist, f).replace(/\\/g, "/").replace(/index\.html$/, "");
const problems = [];
const titles = new Map(), descs = new Map(), ld = [], shortDescs = [];
// F3 (2026-11-11): thin pages that are noindex on purpose (site.noindexPaths in src/data/site.ts). Any OTHER page with
// noindex is a leak; remove a path here and in site.ts together once its page has real content.
const INTENDED_NOINDEX = new Set(["/tools/"]);

// Required properties per type (Google Search Central structured-data docs).
const REQUIRED = {
  Organization: ["name"],
  AboutPage: ["mainEntity"],
  SoftwareApplication: ["name", "offers"],
  FAQPage: ["mainEntity"],
  Article: ["headline", "datePublished", "author", "image"],
  // 2026-11-11 (S1-S3, F4): breadcrumbs, guides, the Mods overview and the devlog index.
  BreadcrumbList: ["itemListElement"],
  TechArticle: ["headline", "datePublished", "dateModified", "author", "image", "about"],
  CollectionPage: ["name", "mainEntity"],
  Blog: ["name", "blogPost"],
};
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Shape checks beyond "the field exists" for the types added 2026-11-11. Returns a list of what is wrong. */
function shape(o, page) {
  const bad = [];
  for (const k of ["datePublished", "dateModified"]) if (o[k] !== undefined && !ISO_DAY.test(o[k])) bad.push(`${k} not YYYY-MM-DD`);
  if (o.datePublished && o.dateModified && o.dateModified < o.datePublished) bad.push("dateModified before datePublished");
  if (o["@type"] === "BreadcrumbList") {
    const l = o.itemListElement || [];
    if (l.length < 2) bad.push("breadcrumb with fewer than 2 steps");
    l.forEach((x, i) => {
      if (x["@type"] !== "ListItem" || x.position !== i + 1 || !x.name || !x.item) bad.push(`itemListElement[${i}] needs ListItem, position ${i + 1}, name, item`);
    });
    if (l[0] && l[0].item !== "/" && !/^https?:\/\/[^/]+\/$/.test(l[0].item)) bad.push("breadcrumb does not start at Home");
    // The trail must be the page's own URL hierarchy: its last step is the page itself.
    const last = l[l.length - 1]?.item || "";
    if (last && !last.endsWith(page)) bad.push(`last breadcrumb step ${last} is not this page`);
  }
  if (o["@type"] === "TechArticle" && !(o.about?.["@id"] && o.about?.name)) bad.push("about needs @id + name");
  if (o["@type"] === "CollectionPage") {
    const il = o.mainEntity;
    if (il?.["@type"] !== "ItemList" || !il.itemListElement?.length) bad.push("mainEntity must be a non-empty ItemList");
    il?.itemListElement?.forEach((x, i) => { if (x.position !== i + 1 || !x.item?.["@id"] || !x.item?.name) bad.push(`ItemList[${i}] needs position + item @id + name`); });
  }
  if (o["@type"] === "Blog") o.blogPost?.forEach((x, i) => { if (!x.headline || !ISO_DAY.test(x.datePublished || "") || !x.url) bad.push(`blogPost[${i}] needs headline, datePublished, url`); });
  return bad;
}
for (const f of pages) {
  const html = fs.readFileSync(f, "utf8");
  // A forwarding page (/mods/ while the site has one mod) has no content of its own to check.
  if (/<meta http-equiv="refresh"/.test(html)) { if (!/<meta name="robots" content="noindex"/.test(html)) problems.push(`${rel(f)}: forwarding page without noindex`); continue; }
  const page = rel(f);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1]?.trim();
  if (!title) problems.push(`${page}: no <title>`);
  if (!desc) problems.push(`${page}: no meta description`);
  // U2 (2026-11-11): search results cut descriptions after about 160 characters. Short ones are listed, not failed.
  const descLen = desc ? desc.replace(/&amp;/g, "&").replace(/&#39;|&quot;/g, "'").length : 0;
  if (descLen > 160) problems.push(`${page}: meta description is ${descLen} characters (max 160)`);
  if (desc && descLen < 120 && !INTENDED_NOINDEX.has(page) && !page.startsWith("/404")) shortDescs.push(`${page} ${descLen}`);
  if (title) titles.set(title, [...(titles.get(title) || []), page]);
  if (desc) descs.set(desc, [...(descs.get(desc) || []), page]);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let o;
    try { o = JSON.parse(m[1]); } catch (e) { problems.push(`${page}: JSON-LD does not parse (${e.message})`); continue; }
    const type = o["@type"];
    const req = (REQUIRED[type] || []).filter((k) => !(type === "SoftwareApplication" && k === "offers" && o.creativeWorkStatus));
    const miss = req.filter((k) => o[k] === undefined || o[k] === "" || (Array.isArray(o[k]) && !o[k].length));
    if (type === "FAQPage") o.mainEntity.forEach((q, i) => { if (!q.name || !q.acceptedAnswer?.text) miss.push(`mainEntity[${i}]`); });
    if (type === "SoftwareApplication" && o.offers && (!o.offers.price || !o.offers.priceCurrency)) miss.push("offers.price/priceCurrency");
    if (o["@context"] !== "https://schema.org") miss.push("@context");
    miss.push(...shape(o, page));
    if (miss.length) problems.push(`${page}: ${type} JSON-LD missing ${miss.join(", ")}`);
    ld.push({ page, type, ok: !miss.length });
  }
  // S1: every page below Home (except the 404) carries exactly one BreadcrumbList.
  const crumbs = [...html.matchAll(/"@type":"BreadcrumbList"/g)].length;
  if (page !== "/" && !page.startsWith("/404") && crumbs !== 1) problems.push(`${page}: ${crumbs} BreadcrumbList blocks (want 1)`);
  if (page === "/" && crumbs) problems.push("/: Home should carry no BreadcrumbList");
  if (page.startsWith("/404")) { if (!/<meta name="robots" content="noindex"/.test(html)) problems.push("404 without noindex"); }
  else if (INTENDED_NOINDEX.has(page)) { if (!/<meta name="robots" content="noindex"/.test(html)) problems.push(`${page}: should be noindex (F3 thin page)`); }
  else if (/<meta name="robots" content="noindex"/.test(html)) problems.push(`${page}: has noindex`);
}
for (const [t, ps] of titles) if (ps.length > 1) problems.push(`duplicate title "${t}": ${ps.join(", ")}`);
for (const [d, ps] of descs) if (ps.length > 1) problems.push(`duplicate description: ${ps.join(", ")}`);

// Our domain is written once, in src/data/site.ts; the build may only use that exact address (no www, no other ending).
// Every other absolute URL in src/ and the build must point at a third party we link to on purpose.
const SITE_URL = (fs.readFileSync("src/data/site.ts", "utf8").match(/^\s*siteUrl:\s*"([^"]*)"/m) || [])[1] || "";
const isOurs = (url) => SITE_URL !== "" && (url === SITE_URL || url.startsWith(SITE_URL + "/"));
const ALLOWED = /^(https?:\/\/)?(www\.)?(drive\.google\.com|schema\.org|static\.cloudflareinsights\.com|plausible\.io|gsap\.com|www\.w3\.org|w3\.org|example\.invalid|sitemaps\.org|google\.com\/schemas\/sitemap-)\b/;
const scan = [...walk(path.resolve("src")), ...walk(dist)].filter((f) => /\.(astro|ts|mjs|js|md|html|css|xml|txt|json)$/.test(f));
const ownDomainOk = (f) => { const r = path.relative(process.cwd(), f).replaceAll("\\", "/"); return !r.startsWith("src/") || r === "src/data/site.ts"; };
const domainHits = [];
for (const f of scan) {
  const t = fs.readFileSync(f, "utf8");
  for (const m of t.matchAll(/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'<>)]*/gi)) if (!ALLOWED.test(m[0]) && !(isOurs(m[0]) && ownDomainOk(f))) domainHits.push(`${path.relative(process.cwd(), f)}: ${m[0]}`);
  const rest = SITE_URL && ownDomainOk(f) ? t.split(SITE_URL).join("") : t;
  if (/greystrom\.(com|net|org|io|gg|dev|co|app|studio|site)\b/i.test(rest)) domainHits.push(`${path.relative(process.cwd(), f)}: greystrom domain`);
}
problems.push(...[...new Set(domainHits)].map((h) => "hard-coded URL: " + h));

const result = { pages: pages.length, uniqueTitles: titles.size, uniqueDescriptions: descs.size, jsonLd: ld, problems };
fs.mkdirSync(".audit", { recursive: true });
fs.writeFileSync(".audit/seo.json", JSON.stringify(result, null, 2));
console.log(`${problems.length ? "FAIL" : "PASS"}  5 SEO: ${pages.length} pages, ${titles.size} unique titles, ${descs.size} unique descriptions, ${ld.length} JSON-LD blocks (${ld.map((x) => x.type).filter((v, i, a) => a.indexOf(v) === i).join(", ")})`);
problems.slice(0, 40).forEach((p) => console.log("  " + p));
if (shortDescs.length) console.log(`note: descriptions under 120 characters (not a failure): ${shortDescs.join(", ")}`);
process.exit(problems.length ? 1 : 0);
