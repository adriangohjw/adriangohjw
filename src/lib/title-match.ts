/** Splits a title into words and separators, flagging the words that match a search. */
export const matchTitle = (
  title: string,
  terms: string[],
): { text: string; isMatch: boolean }[] => {
  const wanted = terms.map((term) => term.toLowerCase());
  return title
    .split(/(?<word>[\p{L}\p{N}]+)/u)
    .filter((text) => text !== "")
    .map((text) => {
      const word = text.toLowerCase();
      // Prefixes match as you type, but one or two letters would match too much.
      const isMatch = wanted.some(
        (term) => word === term || (term.length > 2 && word.startsWith(term)),
      );
      return { text, isMatch };
    });
};
