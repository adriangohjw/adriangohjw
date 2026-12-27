import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://adriangohjw.com",
  output: "static",
  // Emits /blog.html instead of /blog/index.html, so URLs keep having no trailing slash.
  build: { format: "file" },
  trailingSlash: "never",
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
