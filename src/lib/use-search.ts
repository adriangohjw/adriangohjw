import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { getPagefind } from "./pagefind";
import { NOTHING, search, urlWithQuery } from "./search-posts";
import type { Shown } from "./search-posts";

const preloadPagefind = async (): Promise<void> => {
  await Promise.allSettled([getPagefind()]);
};

const keepQueryInUrl = (query: string): void => {
  globalThis.history.replaceState(
    globalThis.history.state,
    "",
    urlWithQuery(globalThis.location.href, query),
  );
};

const keepQuery = (input: HTMLInputElement): void => {
  // Safari resets the input to its default when the back button restores the page.
  input.defaultValue = input.value;

  keepQueryInUrl(input.value);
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

      await search(getPagefind, input, setShown);
    };

    if (inputRef.current) {
      void start(inputRef.current);
    }
  }, []);

  const onInput = (): void => {
    const input = inputRef.current;

    if (input) {
      keepQuery(input);

      void search(getPagefind, input, setShown);
    }
  };

  return { inputRef, onInput, shown };
};
