// Site-wide configuration. siteUrl is the ONLY place the domain lives (spec 8). Leave it empty until the domain is chosen:
// the build then warns and omits the canonical URL, absolute Open Graph URLs and the sitemap.
export const site = {
  siteUrl: "",
  brand: "Greystrom",
  formerly: "Ikigai",
  /** GEO: every name the studio has been known by (the release files and handles say "Ikigai Enhanced"). */
  aliases: ["Ikigai", "Ikigai Enhanced"],
  formerlyLine: "Greystrom, formerly Ikigai",
  tagline: "Story Mode mods for GTA V Enhanced",
  defaultDescription: "Greystrom makes Next Gen Traffic, a Story Mode (single player) mod for GTA V Enhanced (GTA 5 Enhanced): 232 modern vehicles, built to fit the story.",
  ogImage: { src: "/og-default.png", width: 1200, height: 630, alt: "Greystrom" },
  /** Cookie-free analytics (spec 9). Nothing is emitted while the token / domain is empty. */
  analytics: {
    provider: "cloudflare" as "cloudflare" | "plausible" | "none",
    cloudflareToken: "",
    plausibleDomain: "",
    plausibleSrc: "https://plausible.io/js/script.js",
  },
  /** Google Search Console HTML-tag verification value (content of the meta tag). */
  searchConsoleVerification: "",
  /** Cookie banner. Off at launch: the cookie-free analytics need none. Turn on only with a cookie-setting provider. */
  consentEnabled: false,
  email: "",
  /** F3: thin pages kept out of search results until they have real content. They stay in the menu and in llms.txt.
   *  Remove a path here once its page is filled; the sitemap and the robots meta follow this list. */
  // /mods/ only forwards to the mod page while there is one mod; take it out when a second mod is added.
  noindexPaths: ["/tools/", "/mods/"],
} as const;

/** Show empty media slots, "owner asset pending" labels and draft notes: only in the review build (tools/build-review.mjs sets
 *  PUBLIC_SHOW_PENDING=1). Off in dev since 2026-12-26 (owner), so the local preview matches the live site. */
// (import.meta.env is undefined when astro.config.mjs imports this file.)
const env = import.meta.env ?? {};
export const showPending: boolean = env.PUBLIC_SHOW_PENDING === "1";

export const ui = {
  loading: "Loading",
  ready: "Ready",
  consentTitle: "This site can use cookies",
  consentBody: "Cookies help us see how people use the site. Nothing is set unless you accept, and you can change your mind later.",
  decline: "Decline",
  accept: "Accept all",
  pending: "Owner asset pending",
};
