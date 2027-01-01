const MIN_PREFIX_LENGTH = 3;

export const matchTitle = (
  title: string,
  terms: string[],
): { text: string; start: number; isMatch: boolean }[] => {
  const wanted = terms.map((term) => term.toLowerCase());

  return Array.from(
    title.matchAll(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu),
    ({ 0: text, index: start }) => {
      const word = text.toLowerCase();

      const isMatch = wanted.some(
        (term) =>
          word === term ||
          (term.length >= MIN_PREFIX_LENGTH && word.startsWith(term)),
      );

      return { text, start, isMatch };
    },
  );
};
