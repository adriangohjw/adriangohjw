import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import path from "node:path";

import { onRequest } from "../functions/_middleware";

const DIST = path.join(import.meta.dir, "../dist");
const HTML_EXTENSION = /\.html$/u;
const INDEX = /^index$/u;
const SITE = "https://adriangohjw.com";

const BROWSER_ACCEPT =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

const fetchHtml = async (): Promise<Response> =>
  await Promise.resolve(
    new Response("<h1>HTML</h1>", {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }),
  );

const fetchAsset = async (url: string): Promise<Response> => {
  const file = Bun.file(path.join(DIST, new URL(url).pathname));

  return (await file.exists())
    ? new Response(file)
    : new Response("Not found", { status: 404 });
};

const negotiate = async (pathname: string, accept: string): Promise<Response> =>
  await onRequest({
    request: new Request(SITE + pathname, { headers: { Accept: accept } }),
    env: { ASSETS: { fetch: fetchAsset } },
    next: fetchHtml,
  });

const pages = readdirSync(DIST, { recursive: true, encoding: "utf-8" })
  .filter((file) => file.endsWith(".html") && file !== "404.html")
  .map((file) => `/${file.replace(HTML_EXTENSION, "").replace(INDEX, "")}`);

describe.each(pages)("%s", (page) => {
  test("is served as Markdown when requested", async () => {
    const response = await negotiate(page, "text/markdown");

    expect(response.headers.get("Content-Type")).toStartWith("text/markdown");
    expect(response.headers.get("Vary")).toBe("Accept");

    await expect(response.text()).resolves.toStartWith("# ");
  });
});

test.each(["", "*/*", BROWSER_ACCEPT])("'%s' gets HTML", async (accept) => {
  const response = await negotiate("/", accept);

  expect(response.headers.get("Content-Type")).toStartWith("text/html");
  expect(response.headers.get("Vary")).toBe("Accept");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
});

test("finds the quality after other parameters", async () => {
  const response = await negotiate("/", "text/markdown;charset=utf-8;q=1");

  expect(response.headers.get("Content-Type")).toStartWith("text/markdown");
});

test("paths without Markdown fall through", async () => {
  const response = await negotiate("/missing", "text/markdown");

  await expect(response.text()).resolves.toBe("<h1>HTML</h1>");
});

test.each([BROWSER_ACCEPT, "text/markdown"])(
  "only the home page links to llms.txt for %s",
  async (accept) => {
    const home = await negotiate("/", accept);

    const blog = await negotiate("/blog", accept);

    expect(home.headers.get("Link")).toContain(
      '</llms.txt>; rel="describedby"',
    );

    expect(blog.headers.get("Link")).toBeNull();
  },
);
