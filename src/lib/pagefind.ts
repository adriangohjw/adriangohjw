export interface SearchResult {
  url: string;
  excerpt: string;
  meta: { title: string };
}

export interface Pagefind {
  options: (options: {
    ranking: { metaWeights: Record<string, number> };
  }) => Promise<void>;
  init: () => Promise<void>;
  destroy: () => Promise<void>;
  debouncedSearch: (
    query: string,
  ) => Promise<{ results: { data: () => Promise<SearchResult> }[] } | null>;
}

const PAGEFIND_URL = "/pagefind/pagefind.js";

type Searcher = Pick<Pagefind, "debouncedSearch">;

let loading: Promise<Searcher> | undefined;

const forgetLoad = (): void => {
  // oxlint-disable-next-line sonarjs/no-undefined-assignment -- The rule wants null, which unicorn/no-null bans.
  loading = undefined;
};

const isPagefind = (module: unknown): module is Pagefind =>
  typeof module === "object" &&
  module !== null &&
  ["options", "init", "destroy", "debouncedSearch"].every(
    (name) => name in module,
  );

const load = async (): Promise<Searcher> => {
  const pagefind: unknown = await import(
    /* @vite-ignore */
    PAGEFIND_URL
  );

  if (!isPagefind(pagefind)) {
    throw new TypeError(`${PAGEFIND_URL} is not Pagefind`);
  }

  await pagefind.options({ ranking: { metaWeights: { title: 10 } } });

  await pagefind.init();

  return {
    debouncedSearch: async (query) => {
      try {
        return await pagefind.debouncedSearch(query);
      } catch (error) {
        // Pagefind's init() does not wait for the index, so a failed download only shows up here.
        forgetLoad();

        await pagefind.destroy();

        throw error;
      }
    },
  };
};

export const getPagefind = async (): Promise<Searcher> => {
  loading ??= load();

  try {
    return await loading;
  } catch (error) {
    forgetLoad();

    throw error;
  }
};
