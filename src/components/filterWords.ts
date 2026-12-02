/**
 * What Log's list is headed for the query typed, and what it says when nothing matches. A query of
 * blanks is no filter.
 */
export function filterWords(query: string) {
  const trimmed = query.trim();
  return {
    heading: trimmed ? 'Matching foods' : 'All foods',
    nothingFound: `No foods match “${trimmed}”.`,
  };
}
