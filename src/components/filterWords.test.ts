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

  it.each([
    ['', 'Breakfast foods'],
    [' sk ', 'Breakfast foods matching “sk”'],
  ])('heads a list narrowed to a Tag, for a query of %j, %s', (query, heading) => {
    // Given Breakfast chosen, and a query or none
    const typed = query;

    // When the list's words are given
    const words = filterWords(typed, 'Breakfast');

    // Then the heading names the Tag, and the query when there is one
    expect(words.heading).toBe(heading);
  });

  it('says no foods of the Tag match the query when none do', () => {
    // Given Breakfast chosen and a query
    const typed = ' sk ';

    // When the list's words are given
    const words = filterWords(typed, 'Breakfast');

    // Then its empty words name the Tag and quote the query
    expect(words.nothingFound).toBe('No Breakfast foods match “sk”.');
  });
});
