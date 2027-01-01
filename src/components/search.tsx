import type { JSX } from "react";

import type { SearchResult } from "../lib/pagefind";
import { matchTitle } from "../lib/title-match";
import { useSearch } from "../lib/use-search";

const HTML_EXTENSION = /\.html$/u;

const words = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? [];

const markedWords = (html: string): string[] => {
  const excerpt = new DOMParser().parseFromString(html, "text/html");

  return [...excerpt.querySelectorAll("mark")].flatMap((mark) =>
    words(mark.textContent),
  );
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
