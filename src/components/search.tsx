import { useEffect, useRef, useState } from "react";
import type { JSX, RefObject } from "react";

import { matchTitle } from "../lib/title-match";

interface SearchResult {
  url: string;
  excerpt: string;
  meta: { title: string };
}

interface Pagefind {
  options: (options: {
    ranking: { metaWeights: Record<string, number> };
  }) => Promise<void>;
  init: () => Promise<void>;
  debouncedSearch: (
    query: string,
  ) => Promise<{ results: { data: () => Promise<SearchResult> }[] } | null>;
}

const PAGEFIND_URL = "/pagefind/pagefind.js";
const HTML_EXTENSION = /\.html$/u;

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

const getPagefind = async (): Promise<Pagefind> => {
  loading ??= load();

  return await loading;
};

const preloadPagefind = async (): Promise<void> => {
  await Promise.allSettled([getPagefind()]);
};

const words = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? [];

const markedWords = (html: string): string[] => {
  const excerpt = new DOMParser().parseFromString(html, "text/html");

  return [...excerpt.querySelectorAll("mark")].flatMap((mark) =>
    words(mark.textContent),
  );
};

const countMessage = (total: number): string => {
  if (total === 0) {
    return "No posts found";
  }

  return total === 1 ? "1 post" : `${total} posts`;
};

const keepQueryInUrl = (query: string): void => {
  const url = new URL(globalThis.location.href);

  url.search = query === "" ? "" : new URLSearchParams({ q: query }).toString();

  globalThis.history.replaceState(globalThis.history.state, "", url);
};

const keepQuery = (input: HTMLInputElement): void => {
  // Safari resets the input to its default when the back button restores the page.
  input.defaultValue = input.value;

  keepQueryInUrl(input.value);
};

const Result = ({
  result,
  query,
}: {
  readonly result: SearchResult;
  readonly query: string;
}): JSX.Element => {
  const title = matchTitle(result.meta.title, [
    ...words(query),
    ...markedWords(result.excerpt),
  ]);

  return (
    <li>
      <a href={result.url.replace(HTML_EXTENSION, "")}>
        {title.map(({ text, start, isMatch }) => {
          const Tag = isMatch ? "mark" : "span";

          return <Tag key={start}>{text}</Tag>;
        })}
      </a>
      {/* oxlint-disable-next-line react/no-danger -- Pagefind escapes the text and adds only <mark>. */}
      <p dangerouslySetInnerHTML={{ __html: result.excerpt }} />
    </li>
  );
};

interface Shown {
  message: string;
  query: string;
  results: SearchResult[];
}

const NOTHING: Shown = { message: "", query: "", results: [] };

const search = async (
  input: HTMLInputElement,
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

interface SearchState {
  inputRef: RefObject<HTMLInputElement | null>;
  onInput: () => void;
  shown: Shown;
}

const useSearch = (): SearchState => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(NOTHING);

  useEffect(() => {
    const start = async (input: HTMLInputElement): Promise<void> => {
      // Unlike setting value, this keeps text typed before hydration.
      const linkedQuery =
        new URLSearchParams(globalThis.location.search).get("q") ?? "";

      input.defaultValue = linkedQuery;

      if (input.value !== linkedQuery) {
        keepQuery(input);
      }

      await preloadPagefind();

      await search(input, setShown);
    };

    if (inputRef.current) {
      void start(inputRef.current);
    }
  }, []);

  const onInput = (): void => {
    const input = inputRef.current;

    if (input) {
      keepQuery(input);

      void search(input, setShown);
    }
  };

  return { inputRef, onInput, shown };
};

export const Search = (): JSX.Element => {
  const { inputRef, onInput, shown } = useSearch();
  const { message, query, results } = shown;

  return (
    <>
      <search>
        <form action="/search">
          <input
            ref={inputRef}
            className="search-input"
            type="search"
            name="q"
            aria-label="Search blog posts"
            placeholder="Search blog posts"
            autoComplete="off"
            enterKeyHint="search"
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- Searching is all this page is for.
            autoFocus
            onInput={onInput}
          />
        </form>
      </search>
      <output className="search-status">{message}</output>
      <ul className="search-results">
        {results.map((result) => (
          <Result key={result.url} result={result} query={query} />
        ))}
      </ul>
    </>
  );
};
