// Checks the built site in dist/. Run `bun run build` first.
import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { matchTitle } from "../src/lib/title-match";
import legacyUrls from "./legacy-urls.json";

const DIST = path.join(import.meta.dir, "../dist");
const HTML_EXTENSION = /\.html$/u;
const INDEX = /^index$/u;

const UNDELAYED_THEME_SCRIPT =
  /<script data-cfasync="false">[^<]*document\.documentElement\.style\.colorScheme/u;

const SITE = "https://adriangohjw.com";

interface Page {
  ids: Set<string>;
  links: string[];
  headings: number[];
  problems: string[];
}

const readPage = async (file: string): Promise<Page> => {
  const page: Page = { ids: new Set(), links: [], headings: [], problems: [] };

  const rewriter = new HTMLRewriter()
    .on("[id]", {
      element(element) {
        const id = element.getAttribute("id") ?? "";

        if (page.ids.has(id)) {
          page.problems.push(`duplicate id: ${id}`);
        }

        page.ids.add(id);
      },
    })
    .on("a[href], img[src], iframe[src], link[href]", {
      element(element) {
        page.links.push(
          element.getAttribute("href") ?? element.getAttribute("src") ?? "",
        );
      },
    })
    .on("h1, h2, h3, h4, h5, h6", {
      element(element) {
        page.headings.push(Number(element.tagName.slice(1)));
      },
    })
    .on("img", {
      element(element) {
        if ((element.getAttribute("alt") ?? "") === "") {
          page.problems.push(`no alt text: ${element.getAttribute("src")}`);
        }
      },
    })
    .on("iframe", {
      element(element) {
        if ((element.getAttribute("title") ?? "") === "") {
          page.problems.push(`no title: ${element.getAttribute("src")}`);
        }
      },
    });

  await rewriter
    .transform(new Response(Bun.file(path.join(DIST, file))))
    .text();

  return page;
};

const files = readdirSync(DIST, { recursive: true, encoding: "utf-8" }).filter(
  (file) => file.endsWith(".html"),
);

const toUrl = (file: string): string =>
  `/${file.replace(HTML_EXTENSION, "").replace(INDEX, "")}`;

const pages = new Map(
  await Promise.all(
    files.map(async (file) => [toUrl(file), await readPage(file)] as const),
  ),
);

test("every URL and heading link from the Jekyll site still works", () => {
  const missing = Object.entries(legacyUrls).flatMap(([url, ids]) => {
    const page = pages.get(url);

    return page
      ? ids.filter((id) => !page.ids.has(id)).map((id) => `${url}#${id}`)
      : [url];
  });

  expect(missing).toStrictEqual([]);
});

test("robots.txt allows crawlers, opts out of AI training and lists the sitemap", async () => {
  const robots = await Bun.file(path.join(DIST, "robots.txt")).text();

  expect(robots).toContain("User-agent: *");
  expect(robots).toContain("Allow: /");
  expect(robots).not.toContain("Disallow:");
  expect(robots).toContain("ai-train=no");
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test("the sitemap lists every page except the 404 page", async () => {
  const sitemap = await Bun.file(path.join(DIST, "sitemap.xml")).text();

  const listed = Array.from(
    sitemap.matchAll(/<loc>(?<url>[^<]+)<\/loc>/gu),
    (match) => new URL(match.groups?.url ?? "").pathname,
  );

  const expected = [...pages.keys()].filter((url) => url !== "/404");

  expect(listed.toSorted()).toStrictEqual(expected.toSorted());
});

test("the feed has an entry for every blog post", async () => {
  const feed = await Bun.file(path.join(DIST, "feed.xml")).text();

  const posts = readdirSync(path.join(import.meta.dir, "../src/content/blog"));

  expect(feed.split("<item>").length - 1).toBe(posts.length);
});

const readBackLinks = async (file: string): Promise<string[]> => {
  const hrefs: string[] = [];

  await new HTMLRewriter()
    .on(".back a, .siblings .all", {
      element(element) {
        hrefs.push(element.getAttribute("href") ?? "");
      },
    })
    .transform(new Response(Bun.file(path.join(DIST, file))))
    .text();

  return hrefs;
};

test.each([
  ["blog", ""],
  ["study", ""],
  ["talks", "/talks"],
])("every %s post links back to its list twice", async (section, prefix) => {
  const posts = readdirSync(
    path.join(import.meta.dir, "../src/content", section),
  ).map((file) => file.replaceAll(/^\d{4}-\d{2}-\d{2}-|\.md$/gu, ""));

  const backLinks = await Promise.all(
    posts.map(async (slug) => await readBackLinks(`${prefix}/${slug}.html`)),
  );

  expect(backLinks).toStrictEqual(
    posts.map(() => [`/${section}`, `/${section}`]),
  );
});

test("search indexes blog posts only", async () => {
  const marked = await Promise.all(
    files.map(async (file) => {
      const html = await Bun.file(path.join(DIST, file)).text();

      return html.includes("data-pagefind-body") ? [toUrl(file).slice(1)] : [];
    }),
  );

  const posts = readdirSync(
    path.join(import.meta.dir, "../src/content/blog"),
  ).map((file) => file.replaceAll(/^\d{4}-\d{2}-\d{2}-|\.md$/gu, ""));

  expect(marked.flat().toSorted()).toStrictEqual(posts.toSorted());

  const index = Bun.file(path.join(DIST, "pagefind/pagefind-entry.json"));

  await expect(index.json()).resolves.toMatchObject({
    languages: { en: { page_count: posts.length } },
  });
});

const matches = (title: string, terms: string[]): string[] =>
  matchTitle(title, terms)
    .filter(({ isMatch }) => isMatch)
    .map(({ text }) => text);

test("search highlights whole words and longer prefixes in titles", () => {
  expect(matches("4x Faster Query", ["quer", "fa", "4X"])).toStrictEqual([
    "4x",
    "Query",
  ]);
});

describe.each([...pages])("%s", (url, page) => {
  test("has no broken internal links", () => {
    const broken = page.links.filter((link) => {
      const target = new URL(link, SITE + url);

      if (target.origin !== SITE) {
        return false;
      }

      const targetPage = pages.get(target.pathname);

      if (!targetPage) {
        return !existsSync(path.join(DIST, decodeURI(target.pathname)));
      }

      const id = decodeURIComponent(target.hash.slice(1));

      return id !== "" && !targetPage.ids.has(id);
    });

    expect(broken).toStrictEqual([]);
  });

  test("has text alternatives, unique ids and ordered headings", () => {
    const skipped = page.headings.filter(
      (level, index) => level > (page.headings[index - 1] ?? 0) + 1,
    );

    expect(page.problems).toStrictEqual([]);
    expect(page.headings.filter((level) => level === 1)).toHaveLength(1);
    expect(skipped).toStrictEqual([]);
  });
});

test.each(files)(
  "%s keeps Cloudflare Rocket Loader from delaying the theme",
  async (file) => {
    const html = await Bun.file(path.join(DIST, file)).text();

    expect(html).toMatch(UNDELAYED_THEME_SCRIPT);
  },
);
