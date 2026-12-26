import type { InlineLink } from "../lib/links";

// Shared data shapes. Everything the owner may change after launch lives in src/data/*.ts or src/content/*.

/** An image the owner supplied. A missing image is `undefined` and renders as a steel "pending" panel. */
export type Img = {
  src: string; alt: string; width: number; height: number;
  /** Widths exported next to src as <name>-<w>.avif / .webp (e.g. hero.jpg -> hero-1280.avif). Optional. */
  variants?: number[];
  /** Small widths exported for gallery tiles (<name>-640.avif ...), used by thumbSet() in src/lib/media.ts. Optional. */
  thumbs?: number[];
  /** CSS object-position used when the image is cropped (keep the subject in frame), e.g. "50% 72%". */
  focus?: string;
};

export type ModStatus = "released" | "in-development" | "planned";

export type Feature = {
  title: string; body: string[]; list?: string[]; image?: Img;
  /** An evidence block (round 2, owner-approved): shown ONLY once it has real media, before/after pairs or a mission
   *  clip. Never filled with stand-ins. Until then the block, its number and its text are left out everywhere. */
  evidence?: { compare: Compare[]; clip?: { src: string; poster: Img; caption: string } };
  /** A two-column table (label, value) with an optional total row; plain HTML so search and AI tools can read it. */
  table?: { head: [string, string]; rows: [string, string][]; total?: [string, string] };
};

export type Version = { version: string; date?: string; notes: string[] };

export type Compare = { before: Img; after: Img; caption: string };

export type Mod = {
  slug: string;
  /** Platform the mod runs on (the NGT FAQ: "on PC"); first item of the hero facts line. */
  platform?: string;
  /** Full public name, always "Greystrom + description". */
  name: string;
  /** The words after "Greystrom", for tight spots (cards, captions). */
  shortName: string;
  status: ModStatus;
  oneLiner: string;
  /** Former name, mentioned once on the mod page. */
  formerly?: string;
  /** GEO: other spellings people and old pages use (JSON-LD alternateName, llms.txt). */
  aliases?: string[];
  /** Page <title> before " | Greystrom"; defaults to the name. Put the game in it for search (SEO I2). */
  seoTitle?: string;
  seoDescription: string;
  overview: string[];
  /** GEO: one self-contained answer passage (~130-170 words) that opens with "<name> is ...". AI search tools quote passages like this. */
  answer?: { question: string; text: string };
  /** schema.org featureList for the SoftwareApplication markup. */
  featureList?: string[];
  keyImage?: Img;
  /** Optional page-hero image when the key image suits small cards but not the big hero (owner 2026-11-12, NGT).
   *  Falls back to keyImage. Cards, the Mods menu and the share image always use keyImage. */
  heroImage?: Img;
  stats: string[];
  /** The 3 key features on the Home "Featured" block. */
  homeFeatures: string[];
  features: Feature[];
  compare: Compare[];
  gallery: Img[];
  /** `links` (L3): internal links on phrases already in the label or note (src/lib/links.ts). */
  requirements: { label: string; value: string; note?: string; links?: InlineLink[] }[];
  /** Newest first. The status badge's version comes from versions[0]. */
  versions: Version[];
  /** 3 short install steps for "How to get it". */
  install: string[];
  installGuide?: string;
  /** `links` (L3): internal links on phrases already in the answer. The FAQPage JSON-LD keeps the plain text. */
  faq: { q: string; a: string; links?: InlineLink[] }[];
  /** The file visitors download (src/data/download.ts). */
  download?: { url: string; file: string; size: string; host: string };
  devlogTag: "ngt";
  /** Owner text for in-development / planned mods. Empty → pending. */
  plannedText: string[];
  /** Bullet list under the first planned-text paragraph (in-development and planned mods). */
  plannedList?: string[];
  /** How many plannedText paragraphs come before the list (default 1); the rest follow it. */
  plannedListAt?: number;
  /** Heading over the planned text (in-development mods); defaults to "What it will do". */
  plannedHeading?: string;
  /** true while any copy on this mod is a draft awaiting owner approval. */
  draft: boolean;
  /** F4: ISO date (YYYY-MM-DD) the page's visible content last really changed, taken from `git log` on this mod's
   *  entry. Shown as "Last updated" and used as dateModified. Change it only together with a real content change. */
  updated?: string;
};

/** bio: owner-written paragraphs; experience: optional list shown under the bio (e.g. games modded). */
export type Creator = { name: string; role: string; bio?: string[]; experience?: string[]; avatar?: Img };

export type Social = { name: string; url: string; icon: "youtube" | "instagram" | "discord" | "x" | "tiktok" | "twitch" | "link" };

/** Gallery entries for ModGallery / ModLightbox (the rebuild components). */
export type GalleryItem = { kind: "image"; image: Img } | { kind: "compare"; after: Img; before: Img };
