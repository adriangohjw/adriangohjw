import { expect, setDefaultTimeout, test } from "bun:test";

import {
  box,
  failNextRequestFor,
  hasFailed,
  open,
  view,
  waitFor,
  waitForPageAfter,
} from "./browser";

const PHONE = [390, 844] as const;
const DESKTOP = [1280, 800] as const;

setDefaultTimeout(20_000);

const resultsAreShown = `document.querySelector(".search-results a") !== null`;
const resultUrls = `[...document.querySelectorAll(".search-results a")].map((link) => link.pathname)`;
const statusText = `document.querySelector(".search-status").textContent`;

const nextPaint = `new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
})`;

test.each([PHONE, DESKTOP])(
  "search opens from the navbar at %dx%d, ready to type",
  async (width, height) => {
    await open("/", [width, height]);

    const url = await waitForPageAfter(async () => {
      await view.click('.nav-item[href="/search"]');
    });

    expect(new URL(url).pathname).toBe("/search");

    await waitFor(`document.activeElement?.matches(".search-input")`);

    await view.type("postgres");

    await waitFor(resultsAreShown);

    await expect(view.evaluate<string>("location.search")).resolves.toBe(
      "?q=postgres",
    );

    await expect(
      view.evaluate<number>(
        "document.documentElement.scrollWidth - innerWidth",
      ),
    ).resolves.toBeLessThanOrEqual(0);
  },
);

test.each(["opened from a link", "typed"])(
  "search keeps a query that was %s after going back",
  async (source) => {
    await open(source === "typed" ? "/search" : "/search?q=postgres", PHONE);

    if (source === "typed") {
      await waitFor(`document.activeElement?.matches(".search-input")`);

      await view.type("postgres");
    }

    await waitFor(resultsAreShown);

    const url = await waitForPageAfter(async () => {
      await view.click(".search-results a");
    });

    expect(new URL(url).pathname).not.toBe("/search");

    await waitForPageAfter(async () => {
      await view.goBack();
    });

    await view.evaluate(nextPaint);

    await waitFor(
      `document.querySelector(".search-input")?.value === "postgres" && ${resultsAreShown}`,
    );
  },
);

test("search recovers when Pagefind fails to load at first", async () => {
  const pathname = "/pagefind/pagefind.js";

  failNextRequestFor(pathname);

  await open("/search?q=postgres", DESKTOP);

  await waitFor(resultsAreShown);

  expect(hasFailed(pathname)).toBe(true);
});

test.each([
  "pagefind-entry.json",
  ".pf_meta",
  "wasm.en.pagefind",
  ".pf_fragment",
])(
  "search recovers on the next key when %s fails to load at first",
  async (file) => {
    failNextRequestFor(file);

    await open("/search", DESKTOP);

    await waitFor(`document.activeElement?.matches(".search-input")`);

    await view.type("postgre");

    await waitFor(`${statusText} === "Search is unavailable"`);

    expect(hasFailed(file)).toBe(true);

    await view.type("s");

    await waitFor(resultsAreShown);

    await expect(view.evaluate<string>(statusText)).resolves.toEndWith("posts");
  },
);

test("search still ranks titles first after it recovers", async () => {
  const queryThatTitleWeightReorders = "how";

  await open(`/search?q=${queryThatTitleWeightReorders}`, DESKTOP);

  await waitFor(resultsAreShown);

  const ranked = await view.evaluate<string[]>(resultUrls);

  failNextRequestFor("pagefind-entry.json");

  await open("/search", DESKTOP);

  await waitFor(`document.activeElement?.matches(".search-input")`);

  await view.type(queryThatTitleWeightReorders.slice(0, -1));

  await waitFor(`${statusText} === "Search is unavailable"`);

  await view.type(queryThatTitleWeightReorders.slice(-1));

  await waitFor(resultsAreShown);

  await expect(view.evaluate<string[]>(resultUrls)).resolves.toStrictEqual(
    ranked,
  );
});

test("search says when nothing matches", async () => {
  await open("/search?q=zzqqxx", DESKTOP);

  await waitFor(`${statusText} === "No posts found"`);

  await expect(view.evaluate<boolean>(resultsAreShown)).resolves.toBe(false);
});

test.each([PHONE, DESKTOP])(
  "search keeps the footer at the bottom of an empty %dx%d page",
  async (width, height) => {
    await open("/search", [width, height]);

    const footer = await box("footer");

    expect(footer.bottom).toBeGreaterThan(height - 100);

    await expect(
      view.evaluate<number>(
        "document.documentElement.scrollHeight - innerHeight",
      ),
    ).resolves.toBe(0);
  },
);
