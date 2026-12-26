// llms.txt / llms-full.txt (llmstxt.org): a plain-Markdown map of the site and its key facts for AI assistants.
// Built from the same data files as the pages, so the facts never drift from what the site shows.
import { getCollection } from "astro:content";
import { site } from "../data/site";
import { mods, badgeText } from "../data/mods";
import { socials } from "../data/socials";
import { creators, creatorsReady } from "../data/creators";
import { aboutPage } from "../data/pages";
import { absUrl } from "./seo";

// Absolute URLs once the domain is set; root-relative until then.
const u = (path: string) => absUrl(path) || path;

export async function buildLlms(full: boolean) {
  const guides = (await getCollection("guides")).sort((a, b) => a.data.order - b.data.order);
  const posts = (await getCollection("devlog")).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
  const ngt = mods.find((m) => m.status === "released");
  const L: string[] = [];

  L.push(`# ${site.brand}`, "");
  L.push(`> ${aboutPage.answer.text}`, "");
  L.push("Key facts:");
  L.push(`- ${site.brand} is also known as ${site.aliases.join(" and ")}.`);
  if (ngt?.aliases?.length) L.push(`- ${ngt.name} is also written ${[ngt.formerly, ...ngt.aliases].filter(Boolean).join(", ")}.`);
  L.push(`- ${site.brand} was called ${site.formerly} until November 2026. Older pages and files may still say ${site.formerly}.`);
  // Owner text 2026-11-12 (About page): founding and founders.
  if (creatorsReady) L.push(`- ${site.brand} was founded in the second quarter of 2026, as Ikigai Enhanced, by ${creators.map((c) => `${c.name} (${c.role})`).join(" and ")}.`);
  L.push("- Greystrom Next Gen Traffic is for GTA V Enhanced (also written GTA 5 Enhanced; the newer PC edition of Grand Theft Auto V), Story Mode (single player) only. Not for GTA Online, the older Legacy PC edition or consoles.");
  if (ngt?.download) L.push(`- ${ngt.name} is a free download from ${ngt.download.host}: one ${ngt.download.size} zip, "${ngt.download.file}".`);
  L.push("");

  L.push("## Mods", "");
  for (const m of mods) L.push(`- [${m.name}](${u(`/mods/${m.slug}/`)}): ${badgeText(m)}. ${m.oneLiner}`);
  L.push("");

  if (ngt?.answer) {
    L.push(`## ${ngt.answer.question}`, "", ngt.answer.text, "");
    if (full) {
      L.push(`### ${ngt.name}: details`, "");
      ngt.overview.forEach((p) => L.push(p, ""));
      L.push(`Facts: ${ngt.stats.join(" · ")}.`, "");
      // Evidence blocks without real media are hidden on the page, so they are left out here too (round 2, B6).
      for (const f of ngt.features.filter((x) => !x.evidence || x.evidence.compare.length || x.evidence.clip)) {
        L.push(`#### ${f.title}`, "", ...f.body.flatMap((p) => [p, ""]));
        if (f.list) L.push(...f.list.map((x) => `- ${x}`), "");
        if (f.table) {
          const t = f.table;
          L.push(`| ${t.head[0]} | ${t.head[1]} |`, "|---|---|", ...t.rows.map(([k, v]) => `| ${k} | ${v} |`), ...(t.total ? [`| ${t.total[0]} | ${t.total[1]} |`] : []), "");
        }
      }
      L.push("#### Requirements", "", ...ngt.requirements.map((r) => `- ${r.label}: ${r.value}${r.note ? ` (${r.note})` : ""}`), "");
      L.push("#### Version history", "");
      for (const v of ngt.versions) L.push(`- v${v.version}: ${v.notes.join("; ")}.`);
      L.push("", "#### Frequently asked questions", "");
      for (const q of ngt.faq) L.push(`**${q.q}** ${q.a}`, "");
    }
  }

  // Every unreleased mod with owner text.
  // The short file gives the paragraphs before the list and the list; the full file adds the rest and the FAQ.
  for (const m of mods.filter((x) => x.status !== "released" && x.plannedText.length)) {
    const at = m.plannedListAt ?? 1;
    L.push(`## What is ${m.name}?`, "", ...m.plannedText.slice(0, at).flatMap((p) => [p, ""]));
    if (m.plannedList) L.push(...m.plannedList.map((x) => `- ${x}`), "");
    if (full) m.plannedText.slice(at).forEach((p) => L.push(p, ""));
    if (full && m.faq.length) {
      L.push(`### ${m.name}: frequently asked questions`, "");
      for (const q of m.faq) L.push(`**${q.q}** ${q.a}`, "");
    }
  }

  L.push("## About Greystrom", "");
  for (const q of aboutPage.faq) L.push(`**${q.q}** ${q.a}`, "");

  L.push("## Get the mod", "");
  if (ngt?.download) L.push(`- [Download ${ngt.name}](${ngt.download.url}): ${ngt.download.size} zip on ${ngt.download.host}`);
  ngt?.install.forEach((s, i) => L.push(`  ${i + 1}. ${s}`));
  L.push("");

  L.push("## Guides", "");
  for (const g of guides) L.push(`- [${g.data.title}](${u(`/guides/${g.id}/`)}): ${g.data.summary}`);
  L.push("");
  if (full) {
    // Guide headings move down two levels so they nest under "### <guide title>" instead of breaking the outline.
    const nest = (md: string) => md.replace(/^(#{1,3}) /gm, (_, h: string) => `${h}## `);
    for (const g of guides) L.push(`### ${g.data.title}`, "", nest((g.body || "").trim()), "");
  }

  L.push("## Devlog", "");
  for (const p of posts) L.push(`- [${p.data.title}](${u(`/devlog/${p.id}/`)}) (${p.data.date.toISOString().slice(0, 10)}): ${p.data.summary}`);
  L.push("");

  if (socials.length) {
    L.push("## Official links", "");
    for (const s of socials) L.push(`- ${s.name}: ${s.url}`);
    L.push("");
  }
  L.push("## Optional", "");
  L.push(`- [About](${u("/about/")}): the studio`);
  L.push(`- [Tools](${u("/tools/")}): development tools, coming soon`);
  L.push(`- [Privacy](${u("/privacy/")}) · [Terms](${u("/terms/")})`);
  if (!full) L.push(`- [Full text version](${u("/llms-full.txt")}): every fact, FAQ and guide on one page`);
  return L.join("\n") + "\n";
}
