import preact from "@astrojs/preact";
import { defineConfig } from "astro/config";

import { markdownPages } from "./src/lib/markdown-pages";

export default defineConfig({
  site: "https://adriangohjw.com",
  output: "static",
  integrations: [preact({ compat: true }), markdownPages],
  // Emits /blog.html instead of /blog/index.html, so URLs keep having no trailing slash.
  build: { format: "file" },
  trailingSlash: "never",
  // Fetches a page when its link is hovered or focused, so it opens faster.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  experimental: { parallelPrerender: true },
  markdown: {
    shikiConfig: {
      defaultColor: "light-dark()",
      themes: {
        light: "github-light-high-contrast",
        dark: "github-dark-high-contrast",
      },
    },
  },
});
