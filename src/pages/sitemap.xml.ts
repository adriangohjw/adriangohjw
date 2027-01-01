import type { APIRoute } from "astro";

import { postUrl } from "../lib/post-details";
import { getPosts } from "../lib/posts";

export const GET: APIRoute = async ({ site }) => {
  const sections = await Promise.all([
    getPosts("blog"),
    getPosts("talks"),
    getPosts("study"),
  ]);

  const paths = [
    "/",
    "/blog",
    "/talks",
    "/study",
    "/resume",
    "/search",
    ...sections.flat().map((post) => postUrl(post)),
  ];

  const urls = paths.map(
    (path) => `  <url><loc>${new URL(path, site).href}</loc></url>`,
  );

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`,
    { headers: { "Content-Type": "application/xml" } },
  );
};
