import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";

export type Section = "blog" | "study" | "talks";

export type Post = CollectionEntry<Section>;

/** All posts in a section, newest first. */
export const getPosts = async (section: Section): Promise<Post[]> => {
  const posts: Post[] = await getCollection(section);

  return posts.toSorted(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
};

/** Blog posts and study notes live at the root; talks live under /talks. */
export const postUrl = ({ collection, id }: Post): string =>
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

export interface PostPath {
  params: { slug: string };
  props: { post: Post; newer: Post | undefined; older: Post | undefined };
}

/** Entries for getStaticPaths in a section, with the neighbouring posts. */
export const postPaths = async (section: Section): Promise<PostPath[]> => {
  const posts = await getPosts(section);

  return posts.map((post, index) => ({
    params: { slug: post.id },
    props: { post, newer: posts[index - 1], older: posts[index + 1] },
  }));
};
