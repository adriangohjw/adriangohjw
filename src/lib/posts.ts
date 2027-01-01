import { getCollection } from "astro:content";

import { newestFirst, pathsWithNeighbours } from "./post-details";
import type { Post, PostPath, Section } from "./post-details";

/** All posts in a section, newest first. */
export const getPosts = async (section: Section): Promise<Post[]> => {
  const posts: Post[] = await getCollection(section);

  return newestFirst(posts);
};

/** Entries for getStaticPaths in a section, with the neighbouring posts. */
export const postPaths = async (section: Section): Promise<PostPath[]> =>
  pathsWithNeighbours(await getPosts(section));
