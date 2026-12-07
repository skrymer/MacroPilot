import { weighedEntry } from '@/domain/entry';

import { InMemoryEntryStore } from './InMemoryEntryStore';

describe('InMemoryEntryStore', () => {
  it('refuses a weighed entry of a food it was not given, as the table’s key does', async () => {
    // Given a store that knows no food
    const store = new InMemoryEntryStore();
    const oats = { id: 1, name: 'oats', macros: { protein: 13, carbohydrate: 20, fat: 18 } };

    // When an entry of oats is added
    const adding = store.add(weighedEntry(oats, 80, '2026-11-24'));

    // Then it is refused
    await expect(adding).rejects.toThrow('A weighed entry is of a food that is kept');
  });

  it('keeps an entry’s own food and day when it is updated, as the table does', async () => {
    // Given 80 g of oats logged on the 24th, and a food of another id that is kept too
    const oats = { id: 1, name: 'oats', macros: { protein: 13, carbohydrate: 20, fat: 18 } };
    const skyr = { id: 2, name: 'skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } };
    const store = new InMemoryEntryStore([oats, skyr]);
    await store.add(weighedEntry(oats, 80, '2026-11-24'));

    // When it is updated with an entry of the other food on another day
    await store.update(1, weighedEntry(skyr, 50, '2026-11-25'));

    // Then it is still of oats on the 24th, with the new grams
    expect(await store.listOn('2026-11-24')).toMatchObject([
      { id: 1, foodId: 1, name: 'oats', grams: 50 },
    ]);
    expect(await store.listOn('2026-11-25')).toEqual([]);
  });
});
