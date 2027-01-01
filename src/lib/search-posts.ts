import type { Pagefind, SearchResult } from "./pagefind";

const countMessage = (total: number): string => {
  if (total === 0) {
    return "No posts found";
  }

  return total === 1 ? "1 post" : `${total} posts`;
};

export const urlWithQuery = (href: string, query: string): URL => {
  const url = new URL(href);

  url.search = query === "" ? "" : new URLSearchParams({ q: query }).toString();

  return url;
};

export interface Shown {
  message: string;
  query: string;
  results: SearchResult[];
}

export const NOTHING: Shown = { message: "", query: "", results: [] };

export const search = async (
  getPagefind: () => Promise<Pick<Pagefind, "debouncedSearch">>,
  input: { readonly value: string },
  show: (shown: Shown) => void,
): Promise<void> => {
  const query = input.value.trim();

  if (query === "") {
    show(NOTHING);

    return;
  }

  try {
    const pagefind = await getPagefind();

    const found = await pagefind.debouncedSearch(query);

    const wasReplacedByNewerSearch = found === null;

    if (wasReplacedByNewerSearch) {
      return;
    }

    const results = await Promise.all(
      found.results.map(async (result) => await result.data()),
    );

    const isStale = query !== input.value.trim();

    if (!isStale) {
      show({ message: countMessage(results.length), query, results });
    }
  } catch {
    show({ ...NOTHING, message: "Search is unavailable" });
  }
};
