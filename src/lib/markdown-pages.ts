import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { AstroIntegration } from "astro";
import TurndownService from "turndown";

const MIN_FENCE = 3;
const PAGE_ID = "markdown-page";
const NON_CONTENT = 'nav, script, style, [aria-hidden="true"]';

const block = (content: string): string => `\n\n${content}\n\n`;

const select = (root: HTMLElement, selector: string): HTMLElement[] =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

const fenced = (code: string, language: string): string => {
  const runs = code.match(/`+/gu) ?? [];
  const longest = Math.max(MIN_FENCE - 1, ...runs.map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${language}\n${code.replace(/\n$/u, "")}\n${fence}`;
};

const tableRow = (cells: string[]): string => `| ${cells.join(" | ")} |`;

const converter = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  hr: "---",
});

const cellText = (cell: HTMLElement): string =>
  converter
    .turndown(cell)
    .replaceAll(/\s*\n\s*/gu, " ")
    .replaceAll("|", String.raw`\|`);

converter
  .addRule("codeBlock", {
    filter: "pre",
    replacement: (_content, node) => {
      const language = node.attributes.getNamedItem("data-language")?.value;
      return block(fenced(node.textContent, language ?? ""));
    },
  })
  .addRule("embed", {
    filter: "iframe",
    replacement: (_content, node) =>
      block(
        `[${converter.escape(node.getAttribute("title") ?? "")}](${node.getAttribute("src") ?? ""})`,
      ),
  })
  .addRule("time", {
    filter: "time",
    replacement: (content, node) =>
      node.nextElementSibling ? `${content} ` : content,
  })
  .addRule("table", {
    filter: "table",
    replacement: (_content, node) => {
      const rows = select(node, "tr").map((row) =>
        select(row, "th, td").map((cell) => cellText(cell)),
      );
      const [header = [], ...body] = rows;
      const divider = header.map(() => "---");
      return block(
        [header, divider, ...body].map((cells) => tableRow(cells)).join("\n"),
      );
    },
  });

const meta = (page: HTMLElement, key: string): string | null =>
  page
    .querySelector(`meta[name="${key}"], meta[property="${key}"]`)
    ?.getAttribute("content") ?? null;

const frontmatter = (page: HTMLElement): string => {
  const fields = {
    title: meta(page, "og:title"),
    description: meta(page, "description"),
    image: meta(page, "og:image"),
  };
  const lines = Object.entries(fields).flatMap(([key, value]) =>
    value === null ? [] : [`${key}: ${JSON.stringify(value)}`],
  );
  return ["---", ...lines, "---"].join("\n");
};

const prepare = (main: HTMLElement, pageUrl: string): void => {
  for (const node of select(main, NON_CONTENT)) {
    node.remove();
  }
  for (const [selector, attribute] of [
    ["a[href]", "href"],
    ["img[src], iframe[src]", "src"],
  ] as const) {
    for (const node of select(main, selector)) {
      const target = new URL(node.getAttribute(attribute) ?? "", pageUrl);
      node.setAttribute(attribute, target.href);
    }
  }
};

const pageToMarkdown = (page: HTMLElement): string => {
  const main = page.querySelector("main");
  const pageUrl = meta(page, "og:url");
  if (!main || pageUrl === null) {
    throw new Error("Page has no <main> or og:url");
  }
  const structuredData = select(page, 'script[type="application/ld+json"]').map(
    (script) => script.textContent,
  );
  prepare(main, pageUrl);
  const sections = [frontmatter(page), converter.turndown(main)];
  if (structuredData.length > 0) {
    sections.push(fenced(structuredData.join("\n"), "json"));
  }
  return sections.join("\n\n");
};

const pageConverter = new TurndownService().addRule("page", {
  filter: (node) => node.id === PAGE_ID,
  replacement: (_content, page) => pageToMarkdown(page),
});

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
            const markdown = pageConverter.turndown(
              `<div id="${PAGE_ID}">${html}</div>`,
            );
            await writeFile(source.replace(/\.html$/u, ".md"), `${markdown}\n`);
          }),
      );
    },
  },
};
