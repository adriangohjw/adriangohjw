// Checks the navbar and search in a real browser. Run `bun run build` first.
import { afterAll, expect, setDefaultTimeout, test } from "bun:test";

import { box, closeBrowser, open, view, waitFor, type Box } from "./browser";

const PHONE = [390, 844] as const;
const SMALL_PHONE = [320, 568] as const;
const DESKTOP = [1280, 800] as const;
const BLOG_POST = "/reducing-concurrent-database-queries";
const TALK = "/talks/rubysg-how-we-use-searchkick-elasticsearch";
const MIN_TAP_SIZE = 44;

setDefaultTimeout(20_000);
afterAll(closeBrowser);

const navbarWidth = `document.querySelector("header").getBoundingClientRect().width`;
const searchIsOpen = `!document.querySelector(".search").hidden`;

const searchFor = async (query: string): Promise<void> => {
  await view.click(".search-toggle");
  await waitFor(`document.activeElement.matches(".search input")`);
  await view.type(query);
  await waitFor(`document.querySelector(".search-results a")`);
};

test.each([PHONE, SMALL_PHONE])(
  "navbar sits at the bottom of a %dx%d phone with labels and room to tap",
  async (width, height) => {
    await open("/", [width, height]);
    const navbar = await box("header");
    expect(navbar.top).toBeGreaterThan(height / 2);
    expect(navbar.bottom).toBeLessThanOrEqual(height);

    const items = await view.evaluate<
      { label: string; fontSize: number; box: Box; overflows: boolean }[]
    >(`[...document.querySelectorAll(".nav-item")].map((item) => ({
      label: item.textContent.trim(),
      fontSize: parseFloat(getComputedStyle(item).fontSize),
      box: item.getBoundingClientRect().toJSON(),
      overflows: item.scrollWidth > item.clientWidth,
    }))`);
    expect(items.map(({ label }) => label)).toEqual([
      "Home",
      "Blog",
      "Talks",
      "Resume",
      "Search",
    ]);
    for (const item of items) {
      expect(item.fontSize).toBeGreaterThanOrEqual(12);
      expect(item.box.width).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
      expect(item.box.height).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
      expect(item.box.left).toBeGreaterThanOrEqual(0);
      expect(item.box.right).toBeLessThanOrEqual(width);
      expect(item.overflows).toBe(false);
    }
  },
);

test("navbar is complete before any script runs", async () => {
  await open("/", PHONE);
  const hiddenControls = await view.evaluate<number>(
    `fetch("/").then((response) => response.text()).then((html) =>
      new DOMParser().parseFromString(html, "text/html").querySelectorAll(".nav-item[hidden], .theme[hidden]").length)`,
  );
  expect(hiddenControls).toBe(0);
});

test("navbar shrinks on a phone when scrolling down and grows back when scrolling up", async () => {
  await open("/", PHONE);
  const { width } = await box("header");
  await view.evaluate("scrollTo(0, 600)");
  await waitFor(`${navbarWidth} < ${width - 40}`);
  const item = await box(".nav-item");
  expect(item.height).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
  await view.evaluate("scrollTo(0, 400)");
  await waitFor(`${navbarWidth} === ${width}`);
});

test("navbar sits at the top of a wide screen and gains a background on scroll", async () => {
  await open("/", DESKTOP);
  const navbar = await box("header");
  expect(navbar.bottom).toBeLessThan(100);

  const isSeeThrough = `/(?:, |\\/ )0\\)$/.test(getComputedStyle(document.querySelector("header")).backgroundColor)`;
  const supportsFade = await view.evaluate<boolean>(
    `CSS.supports("animation-timeline: scroll()")`,
  );
  if (supportsFade) {
    await waitFor(isSeeThrough);
  }
  await view.evaluate("scrollTo(0, 600)");
  await waitFor(`!${isSeeThrough}`);
  expect(await box("header")).toEqual(navbar);
});

test("navbar scrolls away on a landscape phone", async () => {
  await open("/blog", [844, 390]);
  await view.evaluate("scrollTo(0, 250)");
  await waitFor(
    `document.querySelector("header").getBoundingClientRect().bottom < 0`,
  );
});

test.each([
  ["/", ["Home", "page"]],
  ["/blog", ["Blog", "page"]],
  [BLOG_POST, ["Blog", "true"]],
  [TALK, ["Talks", "true"]],
  ["/study", []],
])("navbar highlights the right link on %s", async (pathname, expected) => {
  await open(pathname, DESKTOP);
  const current = await view.evaluate<string[]>(
    `[...document.querySelectorAll("header [aria-current]")].flatMap((link) => [link.textContent.trim(), link.getAttribute("aria-current")])`,
  );
  expect(current).toEqual(expected);
});

test("navbar does not cover a heading opened from a link", async () => {
  await open(BLOG_POST, DESKTOP);
  const hash = await view.evaluate<string>(
    `[...document.querySelectorAll(".contents a")].at(1).hash`,
  );
  await view.evaluate(`void (location.hash = ${JSON.stringify(hash)})`);
  await waitFor("scrollY > 0");
  const heading = await box(`[id="${decodeURIComponent(hash.slice(1))}"]`);
  const navbar = await box("header");
  expect(heading.top).toBeGreaterThanOrEqual(navbar.bottom);
});

test.each([PHONE, SMALL_PHONE])(
  "search fills a %dx%d phone, with results below the input",
  async (width, height) => {
    await open("/", [width, height]);
    await searchFor("postgres");
    expect(await box(".search")).toMatchObject({
      top: 0,
      left: 0,
      width,
      height,
    });
    const input = await box(".search input");
    const results = await box(".search-results");
    expect(input.top).toBeLessThan(50);
    expect(results.top).toBeGreaterThanOrEqual(input.bottom);
  },
);

test("cancelling search returns to the same place on a phone", async () => {
  await open("/", PHONE);
  await view.evaluate("scrollTo(0, 500)");
  await searchFor("postgres");
  await view.click(".search-cancel");
  await waitFor(`!(${searchIsOpen})`);
  expect(await view.evaluate<number>("scrollY")).toBe(500);
  expect(
    await view.evaluate<boolean>(
      `document.activeElement.matches(".search-toggle")`,
    ),
  ).toBe(true);
});

test("search opens under the navbar on a wide screen and closes with Escape", async () => {
  await open("/", DESKTOP);
  await searchFor("postgres");
  const navbar = await box("header");
  const panel = await box(".search");
  expect(panel.top).toBeGreaterThanOrEqual(navbar.bottom);
  expect(panel.width).toBeLessThanOrEqual(navbar.width);
  await view.press("Escape");
  await waitFor(`!(${searchIsOpen})`);
});

test("search closes when focus moves to the page", async () => {
  await open("/", PHONE);
  await searchFor("postgres");
  await view.evaluate(`document.querySelector("main a").focus()`);
  await waitFor(`!(${searchIsOpen})`);
});

test("search opens the post that was tapped", async () => {
  await open("/", PHONE);
  await searchFor("postgres");
  const href = await view.evaluate<string>(
    `document.querySelector(".search-results a").href`,
  );
  const navigated = Promise.withResolvers<string>();
  view.onNavigated = navigated.resolve;
  await view.click(".search-results a");
  expect(await navigated.promise).toBe(href);
  view.onNavigated = null;
});
