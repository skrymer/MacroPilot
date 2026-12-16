import { weighedEntry } from '@/domain/entry';

import { InMemoryEntryStore } from './InMemoryEntryStore';
import { InMemoryFoodStore } from './InMemoryFoodStore';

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

const BROCCOLI = {
  key: 'F001905',
  name: 'Broccoli',
  macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
};

describe('InMemoryEntryStore, logging a Common food', () => {
  it('makes the Food in the foods it is linked to, and logs the Weighed Entry of it, as SqliteEntryStore does', async () => {
    // Given an entry store linked to a food store with no foods
    const foods = new InMemoryFoodStore();
    const entries = new InMemoryEntryStore();
    entries.makesFoodsIn(foods);

    // When 150 g of broccoli is logged from the catalog
    const logged = await entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');

    // Then Broccoli is a Food linked to F001905, and the Entry of it is given back (47.1 kcal, 6 g protein)
    expect(await foods.list()).toEqual([
      { id: 1, name: 'Broccoli', macros: BROCCOLI.macros, commonKey: 'F001905', tags: [] },
    ]);
    expect(logged).toEqual({
      id: 1,
      day: '2026-12-16',
      foodId: 1,
      grams: 150,
      calories: expect.closeTo(47.1),
      protein: 6,
      name: 'Broccoli',
    });
  });

  it('logs the Food already made from the Common food, under its name now, making no second one', async () => {
    // Given broccoli logged once from the catalog, and its Food since renamed
    const foods = new InMemoryFoodStore();
    const entries = new InMemoryEntryStore();
    entries.makesFoodsIn(foods);
    await entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');
    await foods.update(1, { name: 'Broccoli florets', macros: BROCCOLI.macros });

    // When broccoli is logged from the catalog again
    const logged = await entries.addOfCommonFood(BROCCOLI, 100, '2026-12-17');

    // Then the one Food is kept, and the new Entry is of it, under its name now
    expect((await foods.list()).map(({ id, name }) => [id, name])).toEqual([
      [1, 'Broccoli florets'],
    ]);
    expect(logged).toEqual(expect.objectContaining({ foodId: 1, name: 'Broccoli florets' }));
  });
});

describe('InMemoryEntryStore, a Retired Food of a Common food', () => {
  it('makes the Food anew once the one made from the Common food is Retired', async () => {
    // Given broccoli logged once from the catalog, and its Food since deleted
    const foods = new InMemoryFoodStore();
    const entries = new InMemoryEntryStore();
    entries.makesFoodsIn(foods);
    await entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');
    await foods.delete(1);

    // When broccoli is logged from the catalog again
    const logged = await entries.addOfCommonFood(BROCCOLI, 100, '2026-12-17');

    // Then a new Food is made, linked to it, and the Entry is of that one
    expect(await foods.list()).toEqual([
      expect.objectContaining({ id: 2, name: 'Broccoli', commonKey: 'F001905' }),
    ]);
    expect(logged).toEqual(expect.objectContaining({ foodId: 2 }));
  });

  it('rejects having made no Food and logged no Entry when the entries cannot be written', async () => {
    // Given an entry store that cannot be written, linked to a food store with no foods
    const foods = new InMemoryFoodStore();
    const entries = new InMemoryEntryStore();
    entries.makesFoodsIn(foods);
    entries.unwritable = true;

    // When 150 g of broccoli is logged from the catalog
    const logging = entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');

    // Then it rejects, and neither the Food nor the Entry is kept, as the store's transaction keeps neither
    await expect(logging).rejects.toThrow('The entry cannot be written');
    expect(await foods.list()).toEqual([]);
    expect(await entries.listOn('2026-12-16')).toEqual([]);
  });

  it('makes the Food and logs the Entry only once its writes are let through', async () => {
    // Given an entry store whose writes are held, linked to a food store with no foods
    const foods = new InMemoryFoodStore();
    const entries = new InMemoryEntryStore();
    entries.makesFoodsIn(foods);
    const written = entries.holdWrites();

    // When 150 g of broccoli is logged from the catalog, and the writes are let through after a look
    const logging = entries.addOfCommonFood(BROCCOLI, 150, '2026-12-16');
    const before = { foods: await foods.list(), entries: await entries.listOn('2026-12-16') };
    written();
    await logging;

    // Then nothing was kept while held, and the Food and its Entry are kept once let through
    expect(before).toEqual({ foods: [], entries: [] });
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Broccoli']);
    expect(await entries.listOn('2026-12-16')).toEqual([
      expect.objectContaining({ foodId: 1, grams: 150 }),
    ]);
  });
});
