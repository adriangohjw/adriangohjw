import { expect, setDefaultTimeout, test } from "bun:test";

import { box, open, view, waitFor } from "./browser";

const PHONE = [390, 844] as const;
const DESKTOP = [1280, 800] as const;

setDefaultTimeout(20_000);

const resultsAreShown = `document.querySelector(".search-results a") !== null`;
const statusText = `document.querySelector(".search-status").textContent`;

const nextPaint = `new Promise((resolve) => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
})`;

const waitForPageAfter = async (
  navigate: () => Promise<void>,
): Promise<string> => {
  const navigated = Promise.withResolvers<string>();
  view.onNavigated = navigated.resolve;
  await navigate();
  const url = await navigated.promise;
  view.onNavigated = null;
  await waitFor(`document.readyState === "complete"`);

  return url;
};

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
    expect(await view.evaluate<string>("location.search")).toBe("?q=postgres");
    expect(
      await view.evaluate<number>(
        "document.documentElement.scrollWidth - innerWidth",
      ),
    ).toBeLessThanOrEqual(0);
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

test("search says when nothing matches", async () => {
  await open("/search?q=zzqqxx", DESKTOP);
  await waitFor(`${statusText} === "No posts found"`);
  expect(await view.evaluate<boolean>(resultsAreShown)).toBe(false);
});

test.each([PHONE, DESKTOP])(
  "search keeps the footer at the bottom of an empty %dx%d page",
  async (width, height) => {
    await open("/search", [width, height]);
    const footer = await box("footer");
    expect(footer.bottom).toBeGreaterThan(height - 100);
    expect(
      await view.evaluate<number>(
        "document.documentElement.scrollHeight - innerHeight",
      ),
    ).toBe(0);
  },
);
