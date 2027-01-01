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
  debouncedSearch: (
    query: string,
  ) => Promise<{ results: { data: () => Promise<SearchResult> }[] } | null>;
}

const PAGEFIND_URL = "/pagefind/pagefind.js";

let loading: Promise<Pagefind> | undefined;

const isPagefind = (module: unknown): module is Pagefind =>
  typeof module === "object" &&
  module !== null &&
  ["options", "init", "debouncedSearch"].every((name) => name in module);

const load = async (): Promise<Pagefind> => {
  const pagefind: unknown = await import(
    /* @vite-ignore */
    PAGEFIND_URL
  );

  if (!isPagefind(pagefind)) {
    throw new TypeError(`${PAGEFIND_URL} is not Pagefind`);
  }

  await pagefind.options({ ranking: { metaWeights: { title: 10 } } });

  await pagefind.init();

  return pagefind;
};

export const getPagefind = async (): Promise<Pagefind> => {
  loading ??= load();

  return await loading;
};
