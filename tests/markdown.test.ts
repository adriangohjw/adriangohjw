import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import path from "node:path";

import { onRequest } from "../functions/_middleware";

const DIST = path.join(import.meta.dir, "../dist");
const SITE = "https://adriangohjw.com";
const BROWSER_ACCEPT =
  "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";

const fetchAsset = async (request: Request): Promise<Response> => {
  const file = Bun.file(path.join(DIST, new URL(request.url).pathname));
  return (await file.exists())
    ? new Response(file)
    : new Response("Not found", { status: 404 });
};

const fetchHtml = (): Promise<Response> =>
  Promise.resolve(
    new Response("<h1>HTML</h1>", {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }),
  );

const negotiate = (
  pathname: string,
  accept: string,
  method = "GET",
): Promise<Response> =>
  onRequest({
    request: new Request(SITE + pathname, {
      method,
      headers: { Accept: accept },
    }),
    env: { ASSETS: { fetch: fetchAsset } },
    next: fetchHtml,
  });

const pages = readdirSync(DIST, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".html") && file !== "404.html")
  .map((file) => `/${file.replace(/\.html$/u, "").replace(/^index$/u, "")}`);

describe.each(pages)("%s", (page) => {
  test("is served as Markdown when requested", async () => {
    const response = await negotiate(page, "text/markdown");
    expect(response.headers.get("Content-Type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(response.headers.get("Vary")).toBe("Accept");
    const markdown = await response.text();
    expect(markdown).toStartWith('---\ntitle: "');
    expect(markdown).toMatch(/^# \S/mu);
    expect(markdown).not.toContain("Skip to content");
  });
});

test.each([
  "text/markdown, text/html, */*",
  "text/markdown, text/html;q=0.9",
  "Text/Markdown; charset=utf-8",
])("%s gets Markdown", async (accept) => {
  const response = await negotiate("/", accept);
  expect(await response.text()).toContain('"@type":"Person"');
});

test.each([
  "",
  "*/*",
  BROWSER_ACCEPT,
  "text/markdown;q=0",
  "text/html, text/markdown;q=0.5",
])("'%s' gets HTML", async (accept) => {
  const response = await negotiate("/", accept);
  expect(response.headers.get("Content-Type")).toStartWith("text/html");
  expect(response.headers.get("Vary")).toBe("Accept");
});

test("HEAD gets Markdown headers without a body", async () => {
  const response = await negotiate("/", "text/markdown", "HEAD");
  expect(response.headers.get("Content-Type")).toStartWith("text/markdown");
  expect(await response.text()).toBe("");
});

test("paths without Markdown fall through", async () => {
  const response = await negotiate("/missing", "text/markdown");
  expect(await response.text()).toBe("<h1>HTML</h1>");
});
