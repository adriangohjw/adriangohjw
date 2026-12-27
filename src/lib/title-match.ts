const MIN_PREFIX_LENGTH = 3;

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
      const isMatch = wanted.some(
        (term) =>
          word === term ||
          (term.length >= MIN_PREFIX_LENGTH && word.startsWith(term)),
      );
      return { text, isMatch };
    });
};
