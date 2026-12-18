/**
 * What a filtered list is headed for the query typed, and what it says when nothing matches: Log's
 * Foods, or the catalog's `common foods`. A query of blanks is no filter.
 */
export function filterWords(query: string, tag?: string, noun = 'foods') {
  const trimmed = query.trim();
  const tagged = tag && (trimmed ? `${tag} ${noun} matching “${trimmed}”` : `${tag} ${noun}`);
  return {
    heading: tagged || (trimmed ? `Matching ${noun}` : `All ${noun}`),
    nothingFound: `No ${tag ? `${tag} ` : ''}${noun} match “${trimmed}”.`,
  };
}
