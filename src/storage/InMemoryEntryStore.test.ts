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
});
