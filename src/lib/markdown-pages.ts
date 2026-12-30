import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";
import TurndownService from "turndown";

const converter = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  hr: "---",
})
  .remove(["nav", "script", "style"])
  .addRule("embed", {
    filter: "iframe",
    replacement: (_content, node) =>
      `\n\n[${node.getAttribute("title") ?? ""}](${node.getAttribute("src") ?? ""})\n\n`,
  })
  .addRule("tableSection", {
    filter: ["thead", "tbody"],
    replacement: (content) => content,
  })
  .addRule("tableCell", {
    filter: ["th", "td"],
    replacement: (content) => `| ${content.trim().replaceAll(/\s*\n/gu, " ")} `,
  })
  .addRule("tableRow", {
    filter: "tr",
    replacement: (content, node) =>
      node.parentElement?.nodeName === "THEAD"
        ? `${content}|\n|${" --- |".repeat(node.children.length)}\n`
        : `${content}|\n`,
  });

const toMarkdown = (html: string): string => {
  const main = html
    .slice(html.indexOf("<main"), html.indexOf("</main>"))
    .replaceAll("</time><a", "</time> <a")
    .replaceAll(
      /data-language="(?<language>[^"]*)"><code>/gu,
      '><code class="language-$<language>">',
    );
  return `${converter.turndown(main)}\n`;
};

export const markdownPages: AstroIntegration = {
  name: "markdown-pages",
  hooks: {
    "astro:build:done": async ({ dir }) => {
      const root = fileURLToPath(dir);
      const files = await readdir(root, { recursive: true });
      await Promise.all(
        files
          .filter((file) => file.endsWith(".html") && file !== "404.html")
          .map(async (file) => {
            const source = path.join(root, file);
            const html = await readFile(source, "utf8");
            await writeFile(
              source.replace(/\.html$/u, ".md"),
              toMarkdown(html),
            );
          }),
      );
    },
  },
};
