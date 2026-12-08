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

  it('removes an Ingredient, keeping the others where they were, as the table’s store does', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats and 200 g of skyr
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.addIngredient(id, 2, 200);

    // When the oats are removed
    await recipes.removeIngredient(id, 1);

    // Then Chilli holds the skyr alone
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Skyr', 200],
    ]);
  });

  it('refuses a weighed Recipe’s Food as an Ingredient, as the table’s store does', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g, so Food 2
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);

    // When a Recipe is kept with 200 g of Chilli
    const keeping = recipes.keep('Chilli bowl', 2, 200);

    // Then it is refused, and Chilli is the one Recipe
    await expect(keeping).rejects.toThrow('A recipe is not an ingredient');
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Chilli']);
  });

  it('refuses to weigh a Recipe that is not there, as the table’s store does', async () => {
    // Given Oats and no Recipe
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);

    // When a Recipe that does not exist is weighed at 250 g
    const weighing = recipes.weigh(99, 250, []);

    // Then it is refused as not there, and Oats is the one Food
    await expect(weighing).rejects.toThrow('The recipe is not there');
    expect(await foods.list()).toHaveLength(1);
  });

  it('refuses to weigh a Recipe already weighed, as the table’s store does', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.weigh(id, 250, []);

    // When it is weighed again at 300 g
    const again = recipes.weigh(id, 300, []);

    // Then it is refused, and there is one Chilli Food
    await expect(again).rejects.toThrow('The recipe is weighed already');
    expect((await foods.list()).filter(({ name }) => name === 'Chilli')).toHaveLength(1);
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

  it('weighs a Recipe as the table’s store does: a Food of its Macros per 100 g, tagged, and linked', async () => {
    // Given Porridge of 100 g of oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Porridge', 1, 100);

    // When it is weighed at 250 g cooked, tagged Breakfast
    await recipes.weigh(id, 250, ['Breakfast']);

    // Then Foods holds Porridge at its Macros over 2.5 hundred grams, tagged, and the Recipe links it
    const porridge = (await foods.list()).find(({ name }) => name === 'Porridge')!;
    expect(porridge.macros.protein).toBeCloseTo(13 / 2.5, 10);
    expect(porridge.tags?.map(({ name }) => name)).toEqual(['Breakfast']);
    const [listed] = await recipes.list();
    expect([listed!.cookedGrams, listed!.foodId]).toEqual([250, porridge.id]);
  });
});
