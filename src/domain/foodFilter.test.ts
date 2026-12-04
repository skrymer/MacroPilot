import { logFilter, narrowFoods } from './foodFilter';

describe('logFilter', () => {
  const breakfast = { id: 7, name: 'Breakfast' };
  const skyr = {
    id: 1,
    name: 'Skyr',
    macros: { protein: 11, carbohydrate: 4, fat: 0 },
    tags: [breakfast],
  };
  const oats = {
    id: 2,
    name: 'Oats',
    macros: { protein: 13, carbohydrate: 56, fat: 6 },
    tags: [],
  };

  it.each([
    ['nothing', '', undefined, false, [skyr, oats], undefined],
    ['a query of blanks', '   ', undefined, false, [skyr, oats], undefined],
    ['a query', ' oat ', undefined, true, [oats], undefined],
    ['a Tag', '', 7, true, [skyr], breakfast],
    ['a Tag no food carries, as All', '', 99, false, [skyr, oats], undefined],
  ])('narrows Log for %s', (_, query, tagId, filtering, listed, tag) => {
    // Given Skyr carrying Breakfast and oats none
    const foods = [skyr, oats];

    // When Log's filter is applied
    const applied = logFilter(foods, query, tagId);

    // Then whether it filters, what it lists, and the Tag that counts
    expect(applied).toEqual({ filtering, listed, tag, query: query.trim() });
  });
});

const food = (id: number, name: string) => ({
  id,
  name,
  macros: { protein: 0, carbohydrate: 0, fat: 0 },
});

const OATS = food(1, 'Rolled oats');
const TUNA = food(2, 'Tinned tuna');
const OIL = food(3, 'Olive oil');

describe('narrowFoods', () => {
  it('keeps the foods whose name holds the query, whatever the case of either', () => {
    // Given a catalog
    const foods = [OATS, TUNA, OIL];

    // When it is narrowed by a query in capitals
    const narrowed = narrowFoods(foods, 'TUN');

    // Then the tuna alone is kept
    expect(narrowed).toEqual([TUNA]);
  });

  it.each(['creme fraiche', 'crème'])(
    'finds an accented food by %s, with or without its accents',
    (query) => {
      // Given a catalog with an accented name
      const creme = food(4, 'Crème fraîche');

      // When it is narrowed by the query
      const narrowed = narrowFoods([OATS, creme], query);

      // Then the accented food is kept
      expect(narrowed).toEqual([creme]);
    },
  );

  it.each([
    ['smor', 'Smør'],
    ['aero', 'Ærø'],
    ['strasse', 'Straße'],
  ])('keeps a letter of its own: %s does not find %s', (query, name) => {
    // Given a catalog with a letter that is not an accented one
    const own = food(5, name);

    // When it is narrowed by the query a user would type without it
    const narrowed = narrowFoods([own], query);

    // Then it is not claimed as found
    expect(narrowed).toEqual([]);
  });

  it('finds a food by the middle of its name, typed with spaces around it', () => {
    // Given a catalog
    const foods = [OATS, TUNA, OIL];

    // When it is narrowed by part of a word, between spaces
    const narrowed = narrowFoods(foods, '  ned ');

    // Then the food it is part of is kept
    expect(narrowed).toEqual([TUNA]);
  });

  it('holds nothing back for a query of blanks', () => {
    // Given a catalog
    const foods = [OATS, TUNA, OIL];

    // When it is narrowed by blanks alone
    const narrowed = narrowFoods(foods, '   ');

    // Then every food is kept, in its order
    expect(narrowed).toEqual([OATS, TUNA, OIL]);
  });

  it('keeps the foods carrying the chosen Tag that also hold the query', () => {
    // Given oats and tuna carrying Breakfast, oil none
    const breakfast = { id: 7, name: 'Breakfast' };
    const oats = { ...OATS, tags: [breakfast] };
    const tuna = { ...TUNA, tags: [breakfast] };
    const oil = { ...OIL, tags: [] };

    // When the catalog is narrowed to Breakfast and "o", which the oats and the oil both hold
    const narrowed = narrowFoods([oats, tuna, oil], 'o', breakfast.id);

    // Then the oats alone: Breakfast and "o" together
    expect(narrowed).toEqual([oats]);
  });

  it('leaves out a food carrying another Tag, and one read without Tags', () => {
    // Given oats carrying Breakfast, tuna carrying Lunch, and oil read with no Tags at all
    const breakfast = { id: 7, name: 'Breakfast' };
    const oats = { ...OATS, tags: [breakfast] };
    const tuna = { ...TUNA, tags: [{ id: 8, name: 'Lunch' }] };
    const oil = { ...OIL, tags: undefined };

    // When the catalog is narrowed to Breakfast alone
    const narrowed = narrowFoods([oats, tuna, oil], '', breakfast.id);

    // Then the oats alone
    expect(narrowed).toEqual([oats]);
  });
});
