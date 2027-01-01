import { matchTitle } from "./title-match";

interface SearchResult {
  url: string;
  /** HTML: the post's text, escaped, with matches in <mark>. */
  excerpt: string;
  meta: { title: string };
}

interface Pagefind {
  options: (options: {
    ranking: { metaWeights: Record<string, number> };
  }) => Promise<void>;
  init: () => Promise<void>;
  /** Resolves to null when a newer search has replaced this one. */
  debouncedSearch: (
    query: string,
  ) => Promise<{ results: { data: () => Promise<SearchResult> }[] } | null>;
}

const PAGEFIND_URL = "/pagefind/pagefind.js";

const input = document.querySelector<HTMLInputElement>(".search-input");
const status = document.querySelector<HTMLElement>(".search-status");
const list = document.querySelector<HTMLElement>(".search-results");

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

const getPagefind = (): Promise<Pagefind> => {
  loading ??= load();
  return loading;
};

const preloadPagefind = async (): Promise<void> => {
  await Promise.allSettled([getPagefind()]);
};

const words = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? [];

const renderResult = (result: SearchResult, query: string): HTMLElement => {
  const excerpt = document.createElement("p");
  excerpt.innerHTML = result.excerpt;
  const stemMatches = [...excerpt.querySelectorAll("mark")].flatMap((mark) =>
    words(mark.textContent),
  );

  const link = document.createElement("a");
  link.href = result.url.replace(/\.html$/u, "");
  for (const { text, isMatch } of matchTitle(result.meta.title, [
    ...words(query),
    ...stemMatches,
  ])) {
    const node = document.createElement(isMatch ? "mark" : "span");
    node.textContent = text;
    link.append(node);
  }

  const item = document.createElement("li");
  item.append(link, excerpt);
  return item;
};

const show = (message: string, items: HTMLElement[] = []): void => {
  if (status && list) {
    status.textContent = message;
    list.replaceChildren(...items);
  }
};

const countMessage = (total: number): string => {
  if (total === 0) {
    return "No posts found";
  }
  return total === 1 ? "1 post" : `${total} posts`;
};

const search = async (): Promise<void> => {
  const query = input?.value.trim() ?? "";
  if (query === "") {
    show("");
    return;
  }
  try {
    const pagefind = await getPagefind();
    const found = await pagefind.debouncedSearch(query);
    if (!found) {
      return;
    }
    const results = await Promise.all(
      found.results.map((result) => result.data()),
    );
    const isStale = query !== input?.value.trim();
    if (!isStale) {
      show(
        countMessage(found.results.length),
        results.map((result) => renderResult(result, query)),
      );
    }
  } catch {
    show("Search is unavailable");
  }
};

const keepQueryInUrl = (query: string): void => {
  const url = new URL(window.location.href);
  url.search = query === "" ? "" : new URLSearchParams({ q: query }).toString();
  window.history.replaceState(window.history.state, "", url);
};

if (input) {
  input.defaultValue =
    new URLSearchParams(window.location.search).get("q") ?? "";
  input.addEventListener("input", () => {
    // Safari resets the input to its default when the back button restores the page.
    input.defaultValue = input.value;
    keepQueryInUrl(input.value);
    void search();
  });
}
await preloadPagefind();
await search();
