import { InMemoryFoodStore } from './InMemoryFoodStore';
import { InMemoryRecipeStore } from './InMemoryRecipeStore';

/** The catalog's Broccoli, per 100 g. */
const BROCCOLI = {
  key: 'F001905',
  name: 'Broccoli',
  macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
};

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

  it('keeps a Recipe of a Common food, made a Food linked to it, as the table’s store does', async () => {
    // Given no foods
    const foods = new InMemoryFoodStore();
    const recipes = new InMemoryRecipeStore(foods);

    // When a Recipe is kept with 200 g of broccoli from the catalog
    await recipes.keep('Stir fry', BROCCOLI, 200);

    // Then Broccoli is a Food linked to F001905, and the Recipe holds 200 g of it
    expect((await foods.list()).map(({ id, name, commonKey }) => [id, name, commonKey])).toEqual([
      [1, 'Broccoli', 'F001905'],
    ]);
    const [stirFry] = await recipes.list();
    expect(stirFry!.ingredients.map(({ food, grams }) => [food.id, grams])).toEqual([[1, 200]]);
  });

  it('makes no Food of a Common food when its Recipe is refused a blank name, as the table’s store keeps neither', async () => {
    // Given no foods
    const foods = new InMemoryFoodStore();
    const recipes = new InMemoryRecipeStore(foods);

    // When a Recipe with no name is kept with 200 g of broccoli from the catalog
    const keeping = recipes.keep('', BROCCOLI, 200);

    // Then it is refused, and no Food is made
    await expect(keeping).rejects.toThrow('A recipe needs a name');
    expect(await foods.list()).toEqual([]);
  });

  it('adds a Common food to a kept Recipe, made a Food linked to it, as the table’s store does', async () => {
    // Given Chilli kept with 100 g of oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);

    // When 200 g of broccoli from the catalog is added to it
    await recipes.addIngredient(id, BROCCOLI, 200);

    // Then Broccoli is Food 2, linked to F001905, and Chilli holds 200 g of it after the oats
    expect((await foods.list()).map(({ id: kept, commonKey }) => [kept, commonKey])).toEqual([
      [2, 'F001905'],
      [1, undefined],
    ]);
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food, grams }) => [food.id, grams])).toEqual([
      [1, 100],
      [2, 200],
    ]);
  });

  it('makes no Food of a Common food added at 0 g, as the table’s store keeps neither', async () => {
    // Given Chilli kept with 100 g of oats
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);

    // When 0 g of broccoli from the catalog is added to it
    const adding = recipes.addIngredient(id, BROCCOLI, 0);

    // Then it is refused, and Oats is still the only Food
    await expect(adding).rejects.toThrow('grams must be more than 0');
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Oats']);
  });

  it('makes no Food of a Common food a Recipe is kept with at 0 g, as the table’s store keeps neither', async () => {
    // Given no foods
    const foods = new InMemoryFoodStore();
    const recipes = new InMemoryRecipeStore(foods);

    // When a Recipe is kept with 0 g of broccoli from the catalog
    const keeping = recipes.keep('Stir fry', BROCCOLI, 0);

    // Then it is refused, and no Food is made
    await expect(keeping).rejects.toThrow('grams must be more than 0');
    expect(await foods.list()).toEqual([]);
  });

  it('makes no Food of a Common food when the recipes cannot be written, as the table’s store keeps neither', async () => {
    // Given Chilli kept with 100 g of oats, and recipes that cannot be written
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    recipes.unwritable = true;

    // When 200 g of broccoli from the catalog is added to it
    const adding = recipes.addIngredient(id, BROCCOLI, 200);

    // Then it is refused, and Oats is still the only Food
    await expect(adding).rejects.toThrow('The recipes cannot be written');
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Oats']);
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

  it('weighs a Recipe again by rewriting its one Food with its Tags, as the table’s store does (#394)', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g, tagged Dinner
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.weigh(id, 250, ['Dinner']);

    // When it is weighed again at 200 g, tagged Lunch
    await recipes.weigh(id, 200, ['Lunch']);

    // Then there is one Chilli Food, Food 2, at 13 g of protein over 200 g, tagged Lunch, and the Recipe makes 200 g
    const chillis = (await foods.list()).filter(({ name }) => name === 'Chilli');
    expect(
      chillis.map(({ id: food, macros, tags }) => [food, macros.protein, tags?.map((t) => t.name)]),
    ).toEqual([[2, 6.5, ['Lunch']]]);
    expect((await recipes.list())[0]!.cookedGrams).toBe(200);
  });

  it('makes a weighed Recipe Not weighed yet when its grams change, and not for the grams it had, as the table’s store does', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.weigh(id, 250, []);

    // When the oats are saved at 100 g, and then at 120 g (#394)
    await recipes.addIngredient(id, 1, 100);
    const [same] = await recipes.list();
    await recipes.addIngredient(id, 1, 120);

    // Then it was still weighed, and is now Not weighed yet, still Food 2, its last Cooked weight 250 g
    const [changed] = await recipes.list();
    expect([
      same!.cookedGrams,
      changed!.cookedGrams,
      changed!.foodId,
      changed!.lastCookedGrams,
    ]).toEqual([250, undefined, 2, 250]);
  });

  it('makes a weighed Recipe Not weighed yet when an Ingredient is removed, as the table’s store does', async () => {
    // Given Oats and Skyr, and Chilli of both weighed at 250 g
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.addIngredient(id, 2, 200);
    await recipes.weigh(id, 250, []);

    // When the skyr is taken out (#394)
    await recipes.removeIngredient(id, 2);

    // Then it is Not weighed yet, its last Cooked weight 250 g
    const [chilli] = await recipes.list();
    expect([chilli!.cookedGrams, chilli!.lastCookedGrams]).toEqual([undefined, 250]);
  });

  it('leaves the Food of a Recipe Not weighed yet out of the Foods offered until weighed again, as the table’s store does', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.weigh(id, 250, []);
    const names = async () => (await foods.list()).map(({ name }) => name);

    // When the oats go to 120 g, and then it is weighed again at 300 g (#394)
    await recipes.addIngredient(id, 1, 120);
    const changed = await names();
    await recipes.weigh(id, 300, []);

    // Then Chilli was not offered meanwhile, and is once weighed again
    expect([changed, await names()]).toEqual([['Oats'], ['Chilli', 'Oats']]);
  });

  it('changes the grams of a Retired Ingredient already in the Recipe, as the table’s store does', async () => {
    // Given Oats and Skyr, Chilli of 100 g of oats and 200 g of skyr, and Skyr then deleted so Retired
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.addIngredient(id, 2, 200);
    await foods.delete(2);

    // When the skyr is saved at 150 g (ADR 0018, #394)
    await recipes.addIngredient(id, 2, 150);

    // Then the skyr is at 150 g
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 100],
      ['Skyr', 150],
    ]);
  });

  it('works a weighed Recipe out again when a Food it holds is corrected, as the table’s store does', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g, so Food 2 at 5.2 g protein
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);

    // When the oats' protein is corrected to 26 g (#395)
    await foods.update(1, { name: 'Oats', macros: { protein: 26, carbohydrate: 56, fat: 6 } });

    // Then Food 2 holds 10.4 g
    expect((await foods.list()).find(({ id }) => id === 2)!.macros.protein).toBe(10.4);
  });

  it('lists no Recipe whose Food was deleted, as the table’s store does', async () => {
    // Given Oats, Chilli of 100 g of them weighed at 250 g (Food 2), and Porridge of 80 g Not weighed yet
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    await recipes.weigh(await recipes.keep('Chilli', 1, 100), 250, []);
    await recipes.keep('Porridge', 1, 80);

    // When Chilli's Food is deleted (#395)
    await foods.delete(2);

    // Then only Porridge is listed
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Porridge']);
  });

  it('renames a weighed Recipe’s Food with it, as the table’s store does', async () => {
    // Given Oats, and Chilli of 100 g of them weighed at 250 g, so Food 2
    const foods = new InMemoryFoodStore();
    await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
    const recipes = new InMemoryRecipeStore(foods);
    const id = await recipes.keep('Chilli', 1, 100);
    await recipes.weigh(id, 250, []);

    // When it is renamed Beef chilli (#394)
    await recipes.rename(id, 'Beef chilli');

    // Then Food 2 is Beef chilli too
    expect((await foods.list()).find(({ id: food }) => food === 2)!.name).toBe('Beef chilli');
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
