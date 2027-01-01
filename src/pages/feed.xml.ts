import rss from "@astrojs/rss";
import type { APIRoute } from "astro";

import { postUrl } from "../lib/post-details";
import { getPosts } from "../lib/posts";

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts("blog");

  return await rss({
    title: "Adrian Goh",
    description: "Blog posts by Adrian Goh",
    site: site ?? "",
    trailingSlash: false,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: postUrl(post),
    })),
  });
};
