import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { site } from "./src/data/site.ts";
import tableLabels from "./src/lib/rehype-table-labels.mjs";

// The domain lives only in src/data/site.ts (spec 8). While it is empty there is no `site`, so no canonical
// URLs, no absolute Open Graph URLs and no sitemap; the build prints a warning (src/lib/seo.ts).
const siteUrl = site.siteUrl || undefined;

export default defineConfig({
  site: siteUrl,
  // `npm run build:review` writes the owner-review build (pending labels on) to dist-review.
  outDir: process.env.GREYSTROM_OUT || "./dist",
  devToolbar: { enabled: false },
  // Pages are built as /path/index.html, so every internal link ends in "/" (no redirect hop; SEO I1).
  trailingSlash: "always",
  // F3: noindex pages (site.noindexPaths) are left out of the sitemap too.
  // tableLabels: guide tables carry their header names on each cell (data-label), so phones can stack the rows.
  integrations: [tableLabels(), ...(siteUrl ? [sitemap({ filter: (page) => !/\/404\/?$/.test(page) && !site.noindexPaths.includes(new URL(page).pathname) })] : [])],
  // P1: every page's CSS is inlined into its HTML, so no stylesheet request blocks the first paint.
  build: { inlineStylesheets: "always" },
});
