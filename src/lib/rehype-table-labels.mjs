// Tables in built pages: copy each column's header text onto its body cells as data-label (Edge review round 2), so
// a narrow screen can stack every row into "label: value" lines (pages.css) without repeating any text by hand.
// Runs as an Astro integration after the build (astro:build:done) on the HTML files, because Astro 7's default
// Markdown processor doesn't run rehype plugins without an extra package. Only simple tables (one header row, plain
// <td> cells, as Markdown produces) are touched; cells that already have a data-label are left alone.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/** Adds data-label to the <td>s of every <table> with a <thead> in an HTML string. */
export function labelTables(html) {
  return html.replace(/<table>([\s\S]*?)<\/table>/g, (table, inner) => {
    const head = inner.match(/<thead>[\s\S]*?<\/thead>/)?.[0];
    if (!head) return table;
    const names = [...head.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => strip(m[1]));
    const body = inner.replace(/<tbody>([\s\S]*?)<\/tbody>/g, (tb) =>
      tb.replace(/<tr>([\s\S]*?)<\/tr>/g, (tr, cells) => {
        let i = 0;
        return `<tr>${cells.replace(/<td(?![^>]*data-label)([^>]*)>/g, (m, rest) => { const n = names[i++]; return n ? `<td${rest} data-label="${attr(n)}">` : m; })}</tr>`;
      }));
    return `<table>${body}</table>`;
  });
}

/** Astro integration: label the tables in every built HTML file. */
export default function tableLabels() {
  return {
    name: "greystrom-table-labels",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const root = fileURLToPath(dir);
        const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
          const p = path.join(d, e.name);
          if (e.isDirectory()) return walk(p);
          if (!p.endsWith(".html")) return;
          const s = fs.readFileSync(p, "utf8");
          if (!s.includes("<table>")) return;
          const out = labelTables(s);
          if (out !== s) fs.writeFileSync(p, out);
        });
        walk(root);
      },
    },
  };
}
