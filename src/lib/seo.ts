import { site } from "../data/site";
import { socials } from "../data/socials";
import { creators, creatorsReady } from "../data/creators";
import { modBySlug, singleMod } from "../data/mods";
import { footerLinks, legalLinks } from "../data/nav";
import type { Mod } from "../data/types";

let warned = false;
/** Absolute URL from site.siteUrl, or "" while no domain is set (the build warns once). */
export function absUrl(path: string): string {
  if (!site.siteUrl) {
    if (!warned && import.meta.env.PROD) {
      warned = true;
      console.warn("[greystrom] site.siteUrl is empty: canonical URLs, absolute Open Graph URLs and the sitemap are omitted.");
    }
    return "";
  }
  return new URL(path, site.siteUrl).href;
}

/** Root-relative or absolute, for JSON-LD fields that accept either. */
const urlOrPath = (path: string) => absUrl(path) || path;

/** One identity for the studio across every page's JSON-LD, so AI and search tools join the blocks into one entity. */
const ORG_ID = urlOrPath("/#organization");
const orgRef = () => ({ "@type": "Organization", "@id": ORG_ID, name: site.brand });

export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: site.brand,
    alternateName: site.aliases,
    ...(site.siteUrl ? { url: site.siteUrl } : {}),
    logo: urlOrPath("/brand/greystrom-icon-512.png"),
    description: site.defaultDescription,
    knowsAbout: ["GTA V Enhanced", "GTA 5 Enhanced", "Grand Theft Auto V Story Mode", "Single-player game mods", "Game modification", "Vehicle replacement mods"],
    ...(socials.length ? { sameAs: socials.map((s) => s.url) } : {}),
    // Owner text 2026-11-12: founded in Q2 2026 (as Ikigai Enhanced) by the two founders on the About page.
    foundingDate: "2026",
    ...(creatorsReady ? { founder: creators.map((c) => ({ "@type": "Person", name: c.name, ...(c.role ? { jobTitle: c.role } : {}) })) } : {}),
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.brand,
    alternateName: site.aliases,
    ...(site.siteUrl ? { url: absUrl("/") } : {}),
    publisher: orgRef(),
  };
}

/** One identity per mod, so guides (`about`) and the Mods overview (ItemList) point at the same entity. */
export const modId = (m: Pick<Mod, "slug">) => urlOrPath(`/mods/${m.slug}/#software`);

export function modLd(m: Mod) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": modId(m),
    name: m.name,
    ...(m.updated ? { dateModified: m.updated } : {}),
    ...(m.formerly || m.aliases?.length ? { alternateName: [...new Set([m.formerly, ...(m.aliases ?? [])].filter(Boolean))] } : {}),
    ...(m.status !== "released" ? { creativeWorkStatus: m.status === "in-development" ? "In development" : "Planned" } : {}),
    description: m.seoDescription,
    applicationCategory: "GameApplication",
    applicationSubCategory: "Game modification",
    operatingSystem: "Windows",
    ...(m.versions[0] ? { softwareVersion: m.versions[0].version } : {}),
    ...(m.featureList?.length ? { featureList: m.featureList } : {}),
    ...(m.keyImage ? { image: urlOrPath(m.keyImage.src) } : {}),
    ...(site.siteUrl ? { url: absUrl(`/mods/${m.slug}/`) } : {}),
    author: orgRef(),
    // A free download: price 0, as Google's software-app docs ask for free apps.
    ...(m.status === "released" && m.download ? {
      isAccessibleForFree: true,
      downloadUrl: m.download.url,
      fileSize: m.download.size,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD", url: m.download.url, availability: "https://schema.org/InStock" },
    } : {}),
  };
}

export function aboutPageLd(p: { title: string; description: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: p.title,
    description: p.description,
    ...(site.siteUrl ? { url: absUrl("/about/") } : {}),
    mainEntity: orgRef(),
  };
}

export function faqLd(faq: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

export function articleLd(p: { title: string; summary: string; date: Date; updated?: Date; slug: string; cover?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.summary,
    datePublished: p.date.toISOString().slice(0, 10),
    ...(p.updated ? { dateModified: p.updated.toISOString().slice(0, 10) } : {}),
    ...(site.siteUrl ? { mainEntityOfPage: absUrl(`/devlog/${p.slug}/`) } : {}),
    image: urlOrPath(p.cover || site.ogImage.src),
    author: orgRef(),
    publisher: { ...orgRef(), logo: { "@type": "ImageObject", url: urlOrPath("/brand/greystrom-icon-512.png") } },
  };
}

const publisherLd = () => ({ ...orgRef(), logo: { "@type": "ImageObject", url: urlOrPath("/brand/greystrom-icon-512.png") } });

/** S2: a guide as a TechArticle about its mod (linked by the mod's @id), dated from git (F4). */
export function techArticleLd(p: { title: string; description: string; path: string; mod?: Mod; published?: Date; updated?: Date }) {
  const day = (d?: Date) => d?.toISOString().slice(0, 10);
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: p.title,
    description: p.description,
    ...(p.published ? { datePublished: day(p.published) } : {}),
    ...(p.updated ? { dateModified: day(p.updated) } : {}),
    ...(p.mod ? { about: { "@type": "SoftwareApplication", "@id": modId(p.mod), name: p.mod.name } } : {}),
    ...(site.siteUrl ? { mainEntityOfPage: absUrl(p.path), url: absUrl(p.path) } : {}),
    image: urlOrPath(site.ogImage.src),
    inLanguage: "en",
    author: orgRef(),
    publisher: publisherLd(),
  };
}

/** S3: the Mods overview as a CollectionPage whose main entity is the list of mods (each linked by its @id). */
export function modsCollectionLd(p: { title: string; description: string; mods: Mod[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: p.title,
    description: p.description,
    ...(site.siteUrl ? { url: absUrl("/mods/") } : {}),
    isPartOf: { "@type": "WebSite", name: site.brand, publisher: orgRef() },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: p.mods.length,
      itemListElement: p.mods.map((m, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: { "@type": "SoftwareApplication", "@id": modId(m), name: m.name, url: urlOrPath(`/mods/${m.slug}/`) },
      })),
    },
  };
}

/** S3: the devlog index as a Blog with its posts. */
export function blogLd(p: { title: string; description: string; posts: { title: string; slug: string; date: Date }[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: p.title,
    description: p.description,
    ...(site.siteUrl ? { url: absUrl("/devlog/") } : {}),
    publisher: publisherLd(),
    blogPost: p.posts.map((x) => ({ "@type": "BlogPosting", headline: x.title, datePublished: x.date.toISOString().slice(0, 10), url: urlOrPath(`/devlog/${x.slug}/`), author: orgRef() })),
  };
}

/** S1 + U3: the breadcrumb trail of a path, built from the URL hierarchy (Home > section > item > page).
 *  The section names are the nav and footer labels; mod slugs resolve to the mod name. The last entry is the page
 *  itself: `leaf` names it (a guide or post title); otherwise it comes from the same table. A guide's mod folder
 *  (/guides/<mod>/) has no page of its own, so that step points at the mod's page, the hub its guides belong to. */
export function crumbsFor(path: string, leaf?: string): { name: string; href: string }[] {
  const segs = path.split("/").filter(Boolean);
  const SECTION: Record<string, string> = Object.fromEntries([...footerLinks, ...legalLinks].map((l) => [l.href.replace(/\//g, ""), l.label]));
  const out = [{ name: "Home", href: "/" }];
  segs.forEach((seg, i) => {
    // With one mod, /mods/ only forwards to it, so the trail is Home > mod (owner 2026-12-26).
    if (singleMod && i === 0 && seg === "mods" && segs.length > 1) return;
    const href = "/" + segs.slice(0, i + 1).join("/") + "/";
    const last = i === segs.length - 1;
    const mod = i === 1 && (segs[0] === "mods" || segs[0] === "guides") ? modBySlug(seg) : undefined;
    const name = (last && leaf) || (i === 0 ? SECTION[seg] : mod ? (segs[0] === "mods" ? mod.name : mod.shortName) : undefined) || seg;
    out.push({ name, href: segs[0] === "guides" && i === 1 && mod ? `/mods/${mod.slug}/` : href });
  });
  return out;
}

/** BreadcrumbList for every page below Home (S1). */
export function breadcrumbLd(path: string, leaf?: string) {
  const list = crumbsFor(path, leaf);
  if (list.length < 2) return undefined;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: list.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: urlOrPath(c.href) })),
  };
}

export const pageTitle = (t?: string) => (t ? `${t} | ${site.brand}` : `${site.brand}: ${site.tagline}`);
