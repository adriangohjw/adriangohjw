import { expect, test } from "bun:test";

import type { Pagefind, SearchResult } from "../src/lib/pagefind";
import { search, urlWithQuery } from "../src/lib/search-posts";
import type { Shown } from "../src/lib/search-posts";

type DebouncedSearch = Pagefind["debouncedSearch"];

type Found = Awaited<ReturnType<DebouncedSearch>>;

const posts = (total: number): SearchResult[] =>
  Array.from({ length: total }, (_item, index) => ({
    url: `/post-${index}.html`,
    excerpt: "A post",
    meta: { title: "Post" },
  }));

const found = (total: number): Found => ({
  results: posts(total).map((post) => ({
    data: async () => await Promise.resolve(post),
  })),
});

const shownFor = async (
  input: { value: string },
  debouncedSearch: DebouncedSearch,
): Promise<Shown[]> => {
  const shown: Shown[] = [];

  await search(
    async () => await Promise.resolve({ debouncedSearch }),
    input,
    (next) => {
      shown.push(next);
    },
  );

  return shown;
};

test.each([
  [0, "No posts found"],
  [1, "1 post"],
  [2, "2 posts"],
])("shows %d results as '%s'", async (total, message) => {
  const shown = await shownFor(
    { value: " rails " },
    async (query) =>
      await Promise.resolve(query === "rails" ? found(total) : found(9)),
  );

  expect(shown).toStrictEqual([
    { message, query: "rails", results: posts(total) },
  ]);
});

test("clears the results for a blank query", async () => {
  const shown = await shownFor(
    { value: "  " },
    async () => await Promise.resolve(found(1)),
  );

  expect(shown).toStrictEqual([{ message: "", query: "", results: [] }]);
});

test("shows nothing when a newer search replaced it", async () => {
  const shown = await shownFor(
    { value: "rails" },
    // oxlint-disable-next-line unicorn/no-null -- Pagefind returns null for a replaced search.
    async () => await Promise.resolve(null),
  );

  expect(shown).toStrictEqual([]);
});

test.each([
  ["ruby", 0],
  ["rails ", 1],
])("typing '%s' over 'rails' shows %d updates", async (next, updates) => {
  const input = { value: "rails" };

  const shown = await shownFor(input, async () => {
    input.value = next;

    return await Promise.resolve(found(1));
  });

  expect(shown).toHaveLength(updates);
});

test("says so when search fails", async () => {
  const shown = await shownFor({ value: "rails" }, async () => {
    await Promise.resolve();

    throw new Error("offline");
  });

  expect(shown).toStrictEqual([
    { message: "Search is unavailable", query: "", results: [] },
  ]);
});

test.each([
  ["", "https://adriangohjw.com/search"],
  ["a & b", "https://adriangohjw.com/search?q=a+%26+b"],
])("keeps the query '%s' in the URL", (query, url) => {
  expect(urlWithQuery("https://adriangohjw.com/search?q=old", query).href).toBe(
    url,
  );
});
