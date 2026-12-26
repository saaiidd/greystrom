// Page copy. Every string marked DRAFT was written from the owner's material and awaits owner approval.
// Strings the owner must write are left empty and render as "pending" in dev / review builds.
import type { Img } from "./types";
import { ngtShots } from "./mods";

// Main hero image (owner, 2026-11-09): Franklin, Michael and Trevor over the Los Santos skyline at sunset.
const mainHero: Img = {
  src: "/media/home/hero.jpg", width: 1920, height: 1080, variants: [1280, 1920, 2560], focus: "70% 40%",
  alt: "Franklin, Michael and Trevor look out over the Los Santos skyline at sunset",
};

export const home = {
  seoTitle: "Greystrom: Story Mode (Single Player) Mods for GTA V Enhanced",
  // DRAFT
  brandLine: "Story Mode mods for GTA V Enhanced",
  /** Hero media slot: screenshots now, a looping video later (spec 6.1). Empty → steel panel. */
  hero: {
    kind: "slides" as "slides" | "video",
    // The NGT shot is for the NGT page only (owner, 2026-11-09). A slide with no `mod` has no caption.
    slides: [{ image: mainHero }] as { image: Img; mod?: string }[],
    video: undefined as undefined | { src: string; poster: Img },
    slideMs: 7000,
  },
  statement: {
    tag: "Our vision",
    // DRAFT, shortened from the owner's vision text. Three beats, lit word by word.
    beats: [
      "Bring GTA V Enhanced closer",
      "to the next-generation look of GTA VI",
      "and keep it unmistakably Grand Theft Auto.",
    ],
    /** Owner screenshots for the centre tile (one per beat) and the 6 surrounding tiles. Empty → steel panels. */
    // Owner screenshots (2026-11-10): one centre image per beat, 6 around it. Decorative here (alt=""); the beats are the text.
    main: [ngtShots.emissaryDusk, ngtShots.vinewoodTraffic, ngtShots.desertSuv] as Img[],
    tiles: [ngtShots.riataTrail, ngtShots.tampaGrove, ngtShots.valetHypercar, ngtShots.goldCoupe, ngtShots.grottiDriveway, ngtShots.underpassNight] as Img[],
    draft: true,
  },
  featured: {
    // DRAFT
    // DRAFT (round 2, B7): was "Next-generation traffic for GTA V Enhanced"; owner: "it is indeed gta 6 inspired".
    heading: "GTA VI-inspired traffic for GTA V Enhanced",
    typed: "232 VEHICLES · RE-FITTED TO THE STORY",
    label: "Our mod",
    cta: "See the mod",
    /** Owner image for the section background. Must differ from the card image (owner, 2026-11-09). Empty -> steel. */
    background: ngtShots.riataTrail as Img | undefined,
  },
  projects: { tag: "All projects", heading: "Every Greystrom mod" },
  devlog: { tag: "Devlog", heading: "Latest from the devlog", all: "All posts" },
  download: {
    // DRAFT
    row: "Get the mod",
    caption: "232 MODERN VEHICLES FOR STORY MODE. ONE FREE 3.2\u00a0GB DOWNLOAD.",
  },
};

export const footerCopy = {
  // DRAFT
  heading: "Need help with the mod?",
  support: ["Read the ", "guides", " for installing, NaturalVision Enhanced and troubleshooting."],
};

export const modsPage = {
  seoTitle: "GTA 5 Enhanced Story Mode Mods",
  // DRAFT (U2, 2026-11-11): lengthened from 90 characters with the facts on the mod cards.
  seoDescription: "Every Greystrom mod for GTA V Enhanced (GTA 5 Enhanced) Story Mode, starting with Next Gen Traffic: 232 modern, lore-friendly vehicles.",
  eyebrow: "Mods",
  // DRAFT
  heading: "Greystrom mods",
  intro: "Story Mode (single player) mods for GTA V Enhanced, also called GTA 5 Enhanced, each built to fit the story, not just free roam.",
};

export const toolsPage = {
  seoTitle: "Tools",
  seoDescription: "Greystrom's development tools for GTA V modding are coming soon.",
  eyebrow: "Tools",
  heading: "Development tools",
  line: "Coming soon.",
};

export const aboutPage = {
  seoTitle: "About Greystrom, formerly Ikigai",
  // DRAFT (U2, 2026-11-11): lengthened from 92 characters with the facts in the answer below.
  seoDescription: "Greystrom, formerly Ikigai, is the two-person studio behind Next Gen Traffic, a Story Mode mod with 232 modern vehicles for GTA V Enhanced (GTA 5 Enhanced).",
  eyebrow: "About",
  /** Owner text: what Greystrom does, the vision, formerly Ikigai, the Watch Dogs origin of the name. Empty → pending. */
  lead: "",
  // Owner 2026-11-12: the big statement and the "Formerly Ikigai" line were removed; this heading carries the history.
  historyHeading: "From Ikigai to Greystrom",
  // Owner text, 2026-11-12 (verbatim): the studio story.
  story: [
    "Greystrom was founded in the second quarter of 2026 by two developers under its original name, Ikigai Enhanced.",
    "The team's modding journey began with the development of modding tools, before expanding into a traffic overhaul for GTA V Enhanced. In the fourth quarter of 2026, the team decided to rebrand from Ikigai Enhanced to Greystrom, primarily due to marketing and brand visibility challenges.",
  ] as string[],
  missionTag: "Our mission",
  // DRAFT D24 (owner 2026-11-12, accepting the review): the owner's two mission paragraphs merged into one, in the
  // owner's own words. Original: "Greystrom's primary mission is to completely overhaul and modernize GTA V Enhanced,
  // improving the game through ... performance-focused development." / "Our goal is to build a more refined,
  // immersive, and modern GTA V Enhanced experience while preserving the identity of the original game."
  mission: [
    "Greystrom's mission is to completely overhaul and modernize GTA V Enhanced through carefully designed modifications, enhanced gameplay systems, visual improvements, and performance-focused development, building a more refined, immersive, and modern experience while preserving the identity of the original game.",
  ],
  // DRAFT (GEO): facts from the spec and the mod data; the owner still writes the brand story (T1).
  answer: {
    question: "What is Greystrom?",
    // L1 (2026-11-11): links on words already in the text (first occurrence of each phrase; see src/lib/links.ts).
    links: [
      { text: "Greystrom Next Gen Traffic", href: "/mods/next-gen-traffic/" },
      { text: "free download", href: "/mods/next-gen-traffic/#download" },
      { text: "Greystrom devlog", href: "/devlog/" },
    ],
    // DRAFT D23 (owner 2026-11-12: "these sections repeat"): the history (founding, rename, Watch Dogs name) now lives
    // once, in the owner's story above and the FAQs; this answer keeps only what the mods are and where to get them.
    text: "Greystrom (formerly Ikigai) is a two-person studio that makes Story Mode mods for GTA V Enhanced, the newer PC edition of Grand Theft Auto V. Its mod, Greystrom Next Gen Traffic, replaces 232 Story Mode vehicles with modern, lore-friendly ones and re-fits missions and cutscenes to them. It is a free download, and news about it is published in the Greystrom devlog.",
  },
  faq: [
    { q: "Is Greystrom the same as Ikigai?", a: "Yes. Greystrom is the new name of Ikigai, the studio behind Ikigai Next Gen Traffic. The mod is now called Greystrom Next Gen Traffic; the mod files still carry the Ikigai name until they are renamed." },
    { q: "Was Ikigai Next Gen Traffic renamed?", a: "Yes. Ikigai Next Gen Traffic is now called Greystrom Next Gen Traffic. It is the same mod by the same two people; the mod files still carry the Ikigai name until they are renamed." },
    { q: "Is Greystrom related to Watch Dogs?", a: "The name Greystrom comes from the Watch Dogs games. Greystrom the studio makes Story Mode mods for GTA V Enhanced and is not a Watch Dogs project." },
    { q: "Where can I get Greystrom Next Gen Traffic?", a: "Greystrom Next Gen Traffic is a free download from Google Drive. The link is on the Next Gen Traffic page of the Greystrom website." },
    // DRAFT D22 (2026-11-12): answers built only from the owner's About text.
    { q: "Who founded Greystrom?", a: "Greystrom was founded in the second quarter of 2026 by its two co-founders: Alcatraz Js, the lead designer and modding architect, and B3hold, the lead developer. It started under the name Ikigai Enhanced." },
    { q: "Why did Ikigai Enhanced change its name to Greystrom?", a: "The team rebranded in the fourth quarter of 2026, mainly because of marketing and brand visibility challenges with the old name. The new name, Greystrom, comes from the Watch Dogs games." },
  ],
  teamTag: "Our founders",
  socialsTag: "Follow",
  contactTag: "Contact",
};

export const devlogPage = {
  seoTitle: "Devlog",
  // DRAFT (U2, 2026-11-11): lengthened from 85 characters with the facts on the page (the filters and the first post).
  seoDescription: "Development notes from Greystrom: progress on Next Gen Traffic for GTA V Enhanced, plus studio news such as the rename from Ikigai to Greystrom.",
  eyebrow: "Devlog",
  // DRAFT (owner 2026-11-11: the label and heading must not repeat)
  heading: "Studio news and updates",
  all: "All",
  tagLabels: { ngt: "Next Gen Traffic", brand: "Greystrom" } as Record<string, string>,
};

export const guidesPage = {
  seoTitle: "Guides",
  // DRAFT (U2, 2026-11-11): lengthened from 69 characters with the three guide titles on the page.
  seoDescription: "Guides for Greystrom Next Gen Traffic: install it for GTA V Enhanced step by step, run it with NaturalVision Enhanced, and what to do if something goes wrong.",
  eyebrow: "Guides",
  // DRAFT (owner 2026-11-11: the label and heading must not repeat)
  heading: "Install, set up and fix the mod",
};

export const notFound = {
  searching: "SEARCHING",
  found: "404 · PAGE NOT FOUND",
  home: "Back to home",
  mods: "See the mod",
};

export type LegalBlock = { h: string; p?: string; list?: string[]; ordered?: boolean };
export type LegalDoc = { title: string; updated: string; intro: string; blocks: LegalBlock[]; seoDescription: string };

// Owner approved Privacy and Terms on 2026-11-12 ("i approve privacy policy and terms"): no draft note any more.
export const legalNote = "";

// Spec 9: no cookies, a cookie-free analytics provider, Google Drive as an external site. Updated 2026-12-26.
export const legal: Record<"privacy" | "terms", LegalDoc> = {
  privacy: {
    title: "Privacy Policy",
    updated: "26 December 2026",
    seoDescription: "How the Greystrom website handles your data: no cookies, cookie-free analytics, and downloads from Google Drive, a separate site.",
    intro: "This page explains what the Greystrom website collects when you visit it. The short version: no cookies, no accounts and no tracking across sites.",
    blocks: [
      { h: "1. Who runs this site", p: "This website is run by Greystrom, a two-person studio that makes Story Mode mods for GTA V Enhanced. Greystrom was called Ikigai until November 2026." },
      { h: "2. No cookies", p: "The site sets no cookies and stores nothing in your browser to identify you. Because of that, it shows no cookie banner." },
      { h: "3. Analytics", p: "We count visits with Cloudflare Web Analytics, a privacy-first service that uses no cookies and no fingerprinting. It records aggregate figures only:", list: ["pages viewed and how pages were reached (the referring site)", "the country of the visit, the browser and the device type", "page load performance"] },
      { h: "4. No accounts or forms", p: "The site has no accounts, comments or contact forms. It does not ask for your name, email address or payment details." },
      { h: "5. Google Drive", p: "Downloads happen on Google Drive, a separate site with its own privacy policy. The download link takes you there, and Google handles your data under its own policies." },
      { h: "6. Hosting logs", p: "Like any website, the hosting provider may keep short-lived technical logs, such as IP addresses, to keep the site secure and running." },
      { h: "7. Changes", p: "If this policy changes, the new version will be posted here with a new date." },
    ],
  },
  terms: {
    title: "Terms of Use",
    updated: "26 December 2026",
    seoDescription: "Terms for using the Greystrom website and Greystrom mods for GTA V Enhanced Story Mode.",
    intro: "These terms cover your use of the Greystrom website and of Greystrom mods downloaded through it.",
    blocks: [
      { h: "1. The website", p: "The website shows Greystrom's mods, development posts and guides. It sells nothing: the mod is a free download from Google Drive, under Google's terms." },
      { h: "2. Story Mode only", p: "Greystrom mods are made for GTA V Enhanced Story Mode. Do not use them in GTA Online." },
      { h: "3. Downloads", p: "Download Greystrom mods only through the links on this website. There is no payment, account or membership." },
      { h: "4. Sharing", p: "To share a Greystrom mod, link to this website. Do not re-upload the mod files or the installer." },
      { h: "5. Use at your own risk", p: "Mods change game files. Greystrom's installer backs up what it replaces and can restore it, but keep your own backups. Greystrom is not responsible for lost saves or game issues." },
      { h: "6. Changes", p: "These terms may change. The current version is always on this page." },
    ],
  },
};
