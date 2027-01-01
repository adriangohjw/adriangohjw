import type { CollectionEntry } from "astro:content";

export type Section = "blog" | "study" | "talks";

export type Post = CollectionEntry<Section>;

export const newestFirst = <Item extends { data: { date: Date } }>(
  posts: readonly Item[],
): Item[] =>
  posts.toSorted((a, b) => b.data.date.getTime() - a.data.date.getTime());

/** Blog posts and study notes live at the root; talks live under /talks. */
export const postUrl = ({
  collection,
  id,
}: Pick<Post, "collection" | "id">): string =>
  collection === "talks" ? `/talks/${id}` : `/${id}`;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "Asia/Singapore",
});

export const formatDate = (date: Date): string => dateFormat.format(date);

const WORDS_PER_MINUTE = 200;
const WHITESPACE = /\s+/u;

export const readingMinutes = (text: string): number =>
  Math.ceil(text.trim().split(WHITESPACE).length / WORDS_PER_MINUTE);

export interface PostPath<Item = Post> {
  params: { slug: string };
  props: { post: Item; newer: Item | undefined; older: Item | undefined };
}

/** Entries for getStaticPaths, with the neighbouring posts. */
export const pathsWithNeighbours = <Item extends { id: string }>(
  posts: readonly Item[],
): PostPath<Item>[] =>
  posts.map((post, index) => ({
    params: { slug: post.id },
    props: { post, newer: posts[index - 1], older: posts[index + 1] },
  }));
