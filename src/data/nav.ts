import { download } from "./download";

// Navigation (spec 4). The Mods item opens the mods menu, built from src/data/mods.ts.
export const navLinks = [
  { label: "Devlog", href: "/devlog/" },
  { label: "Guides", href: "/guides/" },
  { label: "Tools", href: "/tools/" },
  { label: "About", href: "/about/" },
];

/** Straight to the file; the steps are on the mod page. */
export const downloadLink = { label: "Download", href: download.url };

export const footerLinks = [
  { label: "Mods", href: "/mods/" },
  { label: "Devlog", href: "/devlog/" },
  { label: "Guides", href: "/guides/" },
  { label: "Tools", href: "/tools/" },
  { label: "About", href: "/about/" },
];

export const legalLinks = [
  { label: "Privacy", href: "/privacy/" },
  { label: "Terms", href: "/terms/" },
];
