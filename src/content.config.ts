import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}-/u;
const MD_EXTENSION = /\.md$/u;

// oxlint-disable-next-line typescript/explicit-function-return-type -- Astro infers the types of the posts from it.
const posts = (name: string) =>
  defineCollection({
    loader: glob({
      base: `./src/content/${name}`,
      pattern: "*.md",
      // 2024-07-02-some-title.md is served as /some-title
      generateId: ({ entry }) =>
        entry.replace(DATE_PREFIX, "").replace(MD_EXTENSION, ""),
    }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      date: z.date(),
      tags: z.array(z.string()).default([]),
      image: z.string().optional(),
      // For posts first published elsewhere.
      canonical_url: z.url().optional(),
      // Study notes still in progress are listed on the home page.
      uncompleted: z.boolean().default(false),
    }),
  });

export const collections = {
  blog: posts("blog"),
  study: posts("study"),
  talks: posts("talks"),
};
