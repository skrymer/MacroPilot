import { InMemoryFoodStore } from './InMemoryFoodStore';

const macros = { protein: 11, carbohydrate: 4, fat: 0.2 };

describe('InMemoryFoodStore', () => {
  it.each([
    ['one that is not there', 99],
    ['a Retired one', 1],
  ])('refuses to update %s, making no Tag, as the table’s store does', async (_what, id) => {
    // Given Skyr deleted, so Retired
    const store = new InMemoryFoodStore();
    await store.add({ name: 'Skyr', macros });
    await store.delete(1);

    // When it is updated, with a Tag
    const updating = store.update(id, { name: 'Changed', macros }, ['Lunch']);

    // Then it is refused, and no Tag is made
    await expect(updating).rejects.toThrow('The food is not kept');
    expect(store.countedTags()).toEqual([]);
  });

  it('keeps a Food’s link to its Common food through a rename and a correction, as the table’s store does', async () => {
    // Given Broccoli made from the Common food F001905
    const store = new InMemoryFoodStore();
    await store.add({ name: 'Broccoli', macros, commonKey: 'F001905' });

    // When it is renamed Broccoli (Coles) and its protein corrected, naming no link
    await store.update(1, { name: 'Broccoli (Coles)', macros: { ...macros, protein: 20 } });

    // Then it keeps its link to F001905
    expect(await store.list()).toMatchObject([{ name: 'Broccoli (Coles)', commonKey: 'F001905' }]);
  });
});
