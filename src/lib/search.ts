// Blog search in the header. Pagefind and its index load when search is first opened.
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

const MAX_RESULTS = 5;
// Written by the build, after Vite has run, so Vite must not try to resolve it.
const PAGEFIND_URL = "/pagefind/pagefind.js";

const button = document.querySelector<HTMLElement>(".search-toggle");
const panel = document.querySelector<HTMLElement>(".search");
const input = document.querySelector<HTMLInputElement>(".search input");
const popup = document.querySelector<HTMLElement>(".search-popup");
const status = document.querySelector<HTMLElement>(".search-status");
const list = document.querySelector<HTMLElement>(".search-results");

let loading: Promise<Pagefind> | undefined;

const load = async (): Promise<Pagefind> => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- Pagefind generates this file untyped.
  const pagefind: Pagefind = await import(
    /* @vite-ignore */
    PAGEFIND_URL
  );
  // Pagefind's default title weight is 5.
  await pagefind.options({ ranking: { metaWeights: { title: 10 } } });
  await pagefind.init();
  return pagefind;
};

const words = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? [];

const renderResult = (result: SearchResult, query: string): HTMLElement => {
  const excerpt = document.createElement("p");
  excerpt.innerHTML = result.excerpt;
  // Pagefind also matches word stems, so reuse the words it marked.
  const marked = [...excerpt.querySelectorAll("mark")].flatMap((mark) =>
    words(mark.textContent),
  );

  const link = document.createElement("a");
  link.href = result.url.replace(/\.html$/u, "");
  for (const { text, isMatch } of matchTitle(result.meta.title, [
    ...words(query),
    ...marked,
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
  if (popup && status && list) {
    popup.hidden = message === "";
    status.textContent = message;
    list.replaceChildren(...items);
  }
};

const countMessage = (total: number): string => {
  if (total === 0) {
    return "No posts found";
  }
  if (total > MAX_RESULTS) {
    return `Top ${MAX_RESULTS} of ${total} posts`;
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
    loading ??= load();
    const pagefind = await loading;
    const found = await pagefind.debouncedSearch(query);
    if (!found) {
      return;
    }
    const results = await Promise.all(
      found.results.slice(0, MAX_RESULTS).map((result) => result.data()),
    );
    // The query may have changed while the results loaded.
    if (query === input?.value.trim()) {
      show(
        countMessage(found.results.length),
        results.map((result) => renderResult(result, query)),
      );
    }
  } catch {
    show("Search is unavailable");
  }
};

const toggle = (isOpen: boolean): void => {
  panel?.toggleAttribute("hidden", !isOpen);
  button?.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) {
    input?.focus();
    loading ??= load();
    // search() reports a failed load once there is a query.
    loading.catch(() => null);
  }
};

button?.removeAttribute("hidden");
button?.addEventListener("click", () => {
  toggle(button.getAttribute("aria-expanded") !== "true");
});
input?.addEventListener("input", () => {
  void search();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && panel?.hidden === false) {
    toggle(false);
    button?.focus();
  }
});
document.addEventListener("click", (event) => {
  const isInside =
    event.target instanceof Node &&
    (panel?.contains(event.target) === true ||
      button?.contains(event.target) === true);
  if (!isInside && panel?.hidden === false) {
    toggle(false);
  }
});
