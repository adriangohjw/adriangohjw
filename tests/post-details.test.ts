import { expect, test } from "bun:test";

import {
  formatDate,
  newestFirst,
  pathsWithNeighbours,
  postUrl,
  readingMinutes,
} from "../src/lib/post-details";

test("sorts posts from newest to oldest", () => {
  const middle = { data: { date: new Date("2025-01-01") } };
  const newest = { data: { date: new Date("2026-01-01") } };
  const oldest = { data: { date: new Date("2024-01-01") } };

  expect(newestFirst([middle, newest, oldest])).toStrictEqual([
    newest,
    middle,
    oldest,
  ]);
});

test("puts only talks under /talks", () => {
  expect(postUrl({ collection: "talks", id: "a" })).toBe("/talks/a");
  expect(postUrl({ collection: "blog", id: "b" })).toBe("/b");
  expect(postUrl({ collection: "study", id: "c" })).toBe("/c");
});

test("links each post to its newer and older neighbours", () => {
  const paths = pathsWithNeighbours([
    { id: "newest" },
    { id: "middle" },
    { id: "oldest" },
  ]);

  expect(
    paths.map(({ params, props }) => [
      props.newer?.id,
      params.slug,
      props.post.id,
      props.older?.id,
    ]),
  ).toStrictEqual([
    [undefined, "newest", "newest", "middle"],
    ["newest", "middle", "middle", "oldest"],
    ["middle", "oldest", "oldest", undefined],
  ]);
});

test("formats dates in Singapore time", () => {
  expect(formatDate(new Date("2027-01-01T18:00:00Z"))).toBe("Jan 2, 2027");
});

test.each([
  [1, 200],
  [2, 201],
])("takes %d min to read %d words", (minutes, count) => {
  expect(readingMinutes(`\n${"word  ".repeat(count)}\n`)).toBe(minutes);
});
