import { describe, expect, test } from "bun:test";

import {
  array,
  assert,
  constant,
  constantFrom,
  integer,
  mixedCase,
  pre,
  property,
  string,
  stringMatching,
} from "fast-check";

import { onRequest } from "../functions/_middleware";
import { toMarkdown } from "../src/lib/markdown-pages";
import { matchTitle } from "../src/lib/title-match";

const ESCAPED_CHARACTER = /\\./gu;
const UNESCAPED_PIPE = /(?<!\\)\|/u;
const EMBED_LINK = /^\[[^[\]]*\]\(https:\/\/example\.com\)\n$/u;

const line = string({ minLength: 1, maxLength: 20 });
const title = string({ unit: "grapheme" });
const word = stringMatching(/^[0-9a-z]{3,12}$/u);
const quality = integer({ min: 0, max: 1000 }).map((value) => value / 1000);

const isServedMarkdown = async (accept: string): Promise<boolean> => {
  const response = await onRequest({
    request: new Request("https://adriangohjw.com/blog", {
      headers: { Accept: accept },
    }),
    env: {
      ASSETS: {
        fetch: async () => await Promise.resolve(new Response("markdown")),
      },
    },
    next: async () => await Promise.resolve(new Response("html")),
  });

  return (await response.text()) === "markdown";
};

const tableRow = (tag: "td" | "th", cells: string[]): string => {
  const html = cells.map((cell) => `<${tag}>${Bun.escapeHTML(cell)}</${tag}>`);

  return `<tr>${html.join("")}</tr>`;
};

const table = (cells: string[]): string =>
  `<main><table><thead>${tableRow("th", cells)}</thead><tbody>${tableRow("td", cells)}</tbody></table></main>`;

const columnsPerRow = (markdown: string): number[] =>
  markdown
    .trim()
    .split("\n")
    .map((row) => row.split(UNESCAPED_PIPE).length - 2);

describe("content negotiation", () => {
  test("serves Markdown when it is accepted at least as much as HTML", async () => {
    await assert(
      property(
        constantFrom("text/html", "text/*", "*/*"),
        quality,
        quality,
        async (htmlRange, html, markdown) => {
          const accept = `${htmlRange};q=${html}, text/markdown;q=${markdown}`;

          await expect(isServedMarkdown(accept)).resolves.toBe(
            markdown > 0 && markdown >= html,
          );
        },
      ),
      {
        examples: [
          ["text/html", 1, 0],
          ["text/html", 0, 0],
          ["text/html", 1, 1],
        ],
      },
    );
  });

  test("ignores the case of media types", async () => {
    await assert(
      property(mixedCase(constant("text/markdown")), async (accept) => {
        await expect(isServedMarkdown(accept)).resolves.toBe(true);
      }),
      { examples: [["TEXT/MARKDOWN"]] },
    );
  });
});

describe("converting HTML to Markdown", () => {
  test("keeps the number of columns in a table", async () => {
    await assert(
      property(array(string(), { minLength: 1, maxLength: 4 }), (cells) => {
        expect(columnsPerRow(toMarkdown(table(cells)))).toStrictEqual([
          cells.length,
          cells.length,
          cells.length,
        ]);
      }),
      { examples: [[["|"]], [[String.raw`\|`]]] },
    );
  });

  test("keeps brackets in an embed's title from ending its link", async () => {
    await assert(
      property(line, (name) => {
        const markdown = toMarkdown(
          `<main><iframe title="${Bun.escapeHTML(name)}" src="https://example.com"></iframe></main>`,
        );

        expect(markdown.replaceAll(ESCAPED_CHARACTER, "")).toMatch(EMBED_LINK);
      }),
      { examples: [["]"], ["[Talk] Scaling"]] },
    );
  });

  test("keeps code that is not blank as it was written", async () => {
    await assert(
      property(array(line, { minLength: 1, maxLength: 4 }), (lines) => {
        const code = lines.join("\n");

        pre(code.trim() !== "");

        const markdown = toMarkdown(
          `<main><pre data-language="ts"><code>${Bun.escapeHTML(code)}</code></pre></main>`,
        );

        expect(markdown).toContain(`ts\n${code}\n`);
      }),
      { examples: [[["```"]]] },
    );
  });
});

describe("search highlights", () => {
  test("split a title without changing its text", async () => {
    await assert(
      property(title, array(title), (text, terms) => {
        const parts = matchTitle(text, terms);

        expect(parts.map((part) => part.text).join("")).toBe(text);

        expect(
          parts.every((part) => text.startsWith(part.text, part.start)),
        ).toBe(true);
      }),
    );
  });

  test("match a word from 3 letters of its start, in any case", async () => {
    await assert(
      property(word, integer({ min: 3, max: 12 }), (text, length) => {
        const term = text.slice(0, length).toUpperCase();

        expect(matchTitle(text, [term])).toStrictEqual([
          { text, start: 0, isMatch: true },
        ]);
      }),
    );
  });

  test("keep the text between words in one part", () => {
    expect(matchTitle("Hi, you", [])).toStrictEqual([
      { text: "Hi", start: 0, isMatch: false },
      { text: ", ", start: 2, isMatch: false },
      { text: "you", start: 4, isMatch: false },
    ]);
  });
});
