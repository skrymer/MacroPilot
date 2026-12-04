/**
 * What Log's list is headed for the query typed, and what it says when nothing matches. A query of
 * blanks is no filter.
 */
export function filterWords(query: string, tag?: string) {
  const trimmed = query.trim();
  const tagged = tag && (trimmed ? `${tag} foods matching “${trimmed}”` : `${tag} foods`);
  return {
    heading: tagged || (trimmed ? 'Matching foods' : 'All foods'),
    nothingFound: `No ${tag ? `${tag} ` : ''}foods match “${trimmed}”.`,
  };
}
