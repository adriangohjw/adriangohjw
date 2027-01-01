import { expect, setDefaultTimeout, test } from "bun:test";

import { box, open, view, waitFor } from "./browser";
import type { Box } from "./browser";

const PHONE = [390, 844] as const;
const SMALL_PHONE = [320, 568] as const;
const DESKTOP = [1280, 800] as const;
const BLOG_POST = "/reducing-concurrent-database-queries";
const TALK = "/talks/rubysg-how-we-use-searchkick-elasticsearch";
const MIN_TAP_SIZE = 44;

setDefaultTimeout(20_000);

const navbarWidth = `document.querySelector("header").getBoundingClientRect().width`;
const labelSize = `parseFloat(getComputedStyle(document.querySelector(".nav-item")).fontSize)`;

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

    for (const item of items) {
      expect(item.fontSize).toBeGreaterThanOrEqual(12);
      expect(item.box.width).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
      expect(item.box.height).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
      expect(item.box.left).toBeGreaterThanOrEqual(0);
      expect(item.box.right).toBeLessThanOrEqual(width);
      expect(item.overflows).toBe(false);
    }

    expect(items.map(({ label }) => label)).toStrictEqual([
      "Home",
      "Blog",
      "Talks",
      "Resume",
      "Search",
    ]);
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

test.each([PHONE, SMALL_PHONE, DESKTOP])(
  "navbar shrinks to icons on a %dx%d screen only while scrolling down",
  async (width, height) => {
    await open("/", [width, height]);

    const full = await box("header");

    await view.evaluate("scrollTo(0, 600)");

    await waitFor(`${labelSize} === 0 && ${navbarWidth} < 275`);

    const items = await view.evaluate<{ name: string; box: Box }[]>(
      `[...document.querySelectorAll(".nav-item")].map((item) => ({
        name: item.textContent.trim(),
        box: item.getBoundingClientRect().toJSON(),
      }))`,
    );

    for (const item of items) {
      expect(item.name).not.toBe("");
      expect(item.box.width).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
      expect(item.box.height).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
    }

    await view.evaluate("scrollTo(0, 400)");

    await waitFor(`${labelSize} >= 12 && ${navbarWidth} === ${full.width}`);
  },
);

test("navbar has no box on a wide page too short to scroll", async () => {
  await open("/search", DESKTOP);

  await waitFor(
    `!CSS.supports("animation-timeline: scroll()") || getComputedStyle(document.querySelector("header")).boxShadow === "none"`,
  );
});

test("navbar shows its labels when a link has keyboard focus", async () => {
  await open("/", DESKTOP);

  await view.evaluate("scrollTo(0, 600)");

  await waitFor(`${labelSize} === 0`);

  await view.evaluate(`document.querySelector(".nav-item").focus()`);

  await waitFor(`${labelSize} >= 12`);
});

test("scrolled navbar recolors when a dark system theme is toggled to light", async () => {
  await open("/", DESKTOP, "dark");

  await view.evaluate("scrollTo(0, 600)");

  const headerBg = `getComputedStyle(document.querySelector("header")).backgroundColor`;

  await waitFor(`!/(?:, |\\/ )0\\)$/.test(${headerBg})`);

  const before = await view.evaluate<string>(headerBg);

  await view.evaluate(`document.querySelector("button.theme").click()`);

  await waitFor(
    `getComputedStyle(document.body).backgroundColor === "rgb(255, 255, 255)"`,
  );

  await expect(view.evaluate<string>(headerBg)).resolves.not.toBe(before);
});

test("theme toggle records the choice in a cookie", async () => {
  await open("/", DESKTOP, "dark");

  await view.evaluate(`document.querySelector("button.theme").click()`);

  const theme = await view.evaluate<string>(
    `sessionStorage.getItem("theme") ?? ""`,
  );

  const cookie = `theme=${theme}`;

  await waitFor(`document.cookie.includes(${JSON.stringify(cookie)})`);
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

  const scrolled = await box("header");

  expect(scrolled.top).toBe(navbar.top);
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
  ["/search", ["Search", "page"]],
  ["/study", []],
])("navbar highlights the right link on %s", async (pathname, expected) => {
  await open(pathname, DESKTOP);

  const current = await view.evaluate<string[]>(
    `[...document.querySelectorAll("header [aria-current]")].flatMap((link) => [link.textContent.trim(), link.getAttribute("aria-current")])`,
  );

  expect(current).toStrictEqual(expected);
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
