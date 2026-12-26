import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Devlog posts (spec 6.5). `mod` drives the filter chips; `draft` marks copy awaiting owner approval.
const devlog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/devlog" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    mod: z.enum(["ngt", "brand"]),
    cover: z.string().optional(),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    /** F4: the day the post's content last changed (git log on the file); Article dateModified. */
    updated: z.coerce.date().optional(),
  }),
});

// Guides (spec 6.6), one folder per mod slug: src/content/guides/<mod>/<guide>.md
const guides = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/guides" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number().default(0),
    draft: z.boolean().default(false),
    /** U2: search description (meta) when it should say more than the card `summary`; defaults to the summary. */
    description: z.string().optional(),
    /** F4 / S2: the day the guide was first written and the day its content last changed, from `git log` on the file. */
    published: z.coerce.date().optional(),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { devlog, guides };
