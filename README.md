# Greystrom website

The website of Greystrom, home of **Greystrom Next Gen Traffic**, a Story Mode mod for GTA V Enhanced.

Built with [Astro](https://astro.build), plain CSS, GSAP and Lenis.

## Run it

Needs Node 22.23 or newer.

```
npm install
npm run dev
```

The site opens at http://localhost:4331. `npm run build` writes the finished site to `dist/`.

## Where things are

| What | File |
| --- | --- |
| Download link, file name and size | `src/data/download.ts` |
| Mod text, features, FAQ, versions | `src/data/mods.ts` |
| Page text, Privacy and Terms | `src/data/pages.ts` |
| Domain, analytics, site name | `src/data/site.ts` |
| Social links | `src/data/socials.ts` |
| Guides and devlog posts | `src/content/` |
| Site checks | `tools/checks/` |

## Publishing

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).
After that it reports the added, changed and removed pages to Bing and other search engines through
[IndexNow](https://www.indexnow.org) (`tools/indexnow.mjs`). The key is the `.txt` file in `public/`; keep it there.

For a custom domain: set it in the repository's Pages settings, then put the same address in `siteUrl` in
`src/data/site.ts`. That turns on canonical links, share images and the sitemap.
