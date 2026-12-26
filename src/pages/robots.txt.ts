import type { APIRoute } from "astro";
import { site } from "../data/site";

// robots.txt (spec 9 + GEO, owner 2026-11-09: be findable and quotable in AI assistants).
// Everyone may crawl everything (User-agent: *). Common AI search crawlers are also listed by name, so the intent is
// explicit even where a host adds its own defaults; a crawler that isn't listed follows the first group.
// Content-Signal (contentsignals.org) states the use preference: search, AI answers and AI training all allowed.
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",            // OpenAI: training, ChatGPT search, user-triggered fetches
  "PerplexityBot", "Perplexity-User",                   // Perplexity
  "Google-Extended", "Googlebot",                       // Google: Gemini / AI Overviews use the normal index
  "Bingbot",                                            // Bing index (Copilot; ChatGPT search also draws on Bing)
  "Applebot", "Applebot-Extended",                      // Apple Intelligence
  "Meta-ExternalAgent", "Amazonbot", "DuckAssistBot", "MistralAI-User", "CCBot", // others incl. Common Crawl
];

export const GET: APIRoute = () => {
  const lines = [
    "# Greystrom: Story Mode mods for GTA V Enhanced",
    "User-agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    "Allow: /",
    "",
    "# AI search and assistant crawlers are welcome.",
    ...AI_CRAWLERS.map((ua) => `User-agent: ${ua}`),
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    "Allow: /",
  ];
  if (site.siteUrl) lines.push("", `Sitemap: ${new URL("/sitemap-index.xml", site.siteUrl).href}`);
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
