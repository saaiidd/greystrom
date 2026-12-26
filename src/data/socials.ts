import type { Social } from "./types";

// Social links, shown in the footer, on /about, on unreleased mod pages, in the JSON-LD and in llms.txt.
// Empty since 2026-12-26 (owner: "we dont have one right now"): an empty list hides every one of those blocks.
// To add one: { name: "YouTube", url: "https://...", icon: "youtube" }
export const socials: Social[] = [];
