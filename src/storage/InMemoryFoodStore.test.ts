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
});
