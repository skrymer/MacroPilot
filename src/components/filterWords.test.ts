import { filterWords } from './filterWords';

describe('filterWords', () => {
  it.each(['', '  '])('heads an unfiltered list All foods, for a query of %j', (query) => {
    // Given no query, or one of blanks
    const typed = query;

    // When the list's words are given
    const words = filterWords(typed);

    // Then the list holds all foods
    expect(words.heading).toBe('All foods');
  });

  it('heads a filtered list Matching foods', () => {
    // Given a query
    const typed = ' sk ';

    // When the list's words are given
    const words = filterWords(typed);

    // Then the list holds the matching foods
    expect(words.heading).toBe('Matching foods');
  });

  it('says no foods match the query, trimmed, when none do', () => {
    // Given a query with blanks around it
    const typed = ' sk ';

    // When the list's words are given
    const words = filterWords(typed);

    // Then its empty words quote the query as it reads
    expect(words.nothingFound).toBe('No foods match “sk”.');
  });
});
