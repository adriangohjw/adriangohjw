import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { getPagefind } from "./pagefind";
import type { SearchResult } from "./pagefind";

const preloadPagefind = async (): Promise<void> => {
  await Promise.allSettled([getPagefind()]);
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

export const useSearch = (): SearchState => {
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
