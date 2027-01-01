import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";
import TurndownService from "turndown";

const HTML_EXTENSION = /\.html$/u;

const converter: TurndownService = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  hr: "---",
})
  .remove(["nav", "script", "style"])
  .addRule("embed", {
    filter: "iframe",
    replacement: (_content, node) =>
      `\n\n[${converter.escape(node.getAttribute("title") ?? "")}](${node.getAttribute("src") ?? ""})\n\n`,
  })
  .addRule("tableSection", {
    filter: ["thead", "tbody"],
    replacement: (content) => content,
  })
  .addRule("tableCell", {
    filter: ["th", "td"],
    replacement: (content) => {
      const text = content
        .trim()
        .replaceAll(/\s+/gu, " ")
        .replaceAll("|", String.raw`\|`);

      return `| ${text} `;
    },
  })
  .addRule("tableRow", {
    filter: "tr",
    replacement: (content, node) =>
      node.parentElement?.nodeName === "THEAD"
        ? `${content}|\n|${" --- |".repeat(node.children.length)}\n`
        : `${content}|\n`,
  });

export const toMarkdown = (html: string): string => {
  const main = html
    .slice(html.indexOf("<main"), html.indexOf("</main>"))
    .replaceAll("</time><a", "</time> <a")
    .replaceAll(
      /data-language="(?<language>[^"]*)"><code>/gu,
      '><code class="language-$<language>">',
    );

  return `${converter.turndown(main)}\n`;
};

const writeMarkdown = async (source: string): Promise<void> => {
  const html = await readFile(source, "utf-8");

  await writeFile(source.replace(HTML_EXTENSION, ".md"), toMarkdown(html));
};

export const writeMarkdownPages = async ({
  dir,
}: {
  dir: URL;
}): Promise<void> => {
  const root = fileURLToPath(dir);

  const files = await readdir(root, { recursive: true });

  await Promise.all(
    files.flatMap((file) =>
      file.endsWith(".html") && file !== "404.html"
        ? [writeMarkdown(path.join(root, file))]
        : [],
    ),
  );
};

export const markdownPages: AstroIntegration = {
  name: "markdown-pages",
  hooks: { "astro:build:done": writeMarkdownPages },
};
