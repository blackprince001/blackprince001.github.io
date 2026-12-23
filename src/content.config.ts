import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const writing = defineCollection({
  // Git ignores src/content/drafts. Builds read it too, because they share an index with the dev
  // server, but every page skips entries marked draft unless the dev server is running.
  loader: glob({ pattern: ["*.mdx", "drafts/*.mdx"], base: "./src/content" }),
  schema: z.object({
    title: z.string(),
    publishDate: z.coerce.date(),
    tag: z.string(),
    description: z.string().optional(),
    readingTime: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const shorts = defineCollection({
  loader: glob({ pattern: "*.mdx", base: "./src/content/shorts" }),
  schema: z.object({
    title: z.string(),
    publishedAt: z.coerce.date(),
    tag: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    summary: z.string().optional(),
    draft: z.boolean().default(false),
  }).transform((data) => ({ ...data, tags: data.tags ?? data.tag ?? [] })),
});

export const collections = { writing, shorts };
