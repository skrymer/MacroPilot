import { InMemoryFoodStore } from './InMemoryFoodStore';
import { InMemoryRecipeStore } from './InMemoryRecipeStore';

describe('InMemoryRecipeStore', () => {
  it('refuses a Food that is not kept as an Ingredient, as the table’s store does', async () => {
    // Given Oats, deleted so Retired
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await foods.delete(1);
    const recipes = new InMemoryRecipeStore(foods);

    // When a Recipe is kept with 100 g of them
    const keeping = recipes.keep('Chilli', 1, 100);

    // Then it is refused, and no Recipe is listed
    await expect(keeping).rejects.toThrow('The food is not kept');
    expect(await recipes.list()).toEqual([]);
  });

  it.each(['', '   '])('refuses the name %j, as the table’s store does', async (name) => {
    // Given Oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);

    // When a Recipe with that name is kept with 100 g of oats
    const keeping = recipes.keep(name, 1, 100);

    // Then it is refused, and no Recipe is listed
    await expect(keeping).rejects.toThrow('A recipe needs a name');
    expect(await recipes.list()).toEqual([]);
  });

  it('lists Recipes in order of name, as the table’s store does', async () => {
    // Given Oats, and Porridge kept before Bowl
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.keep('Porridge', 1, 80);
    await recipes.keep('Bowl', 1, 40);

    // When the Recipes are listed
    const listed = await recipes.list();

    // Then Bowl comes first
    expect(listed.map(({ name }) => name)).toEqual(['Bowl', 'Porridge']);
  });
});
