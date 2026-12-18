import { weighedEntry } from '@/domain/entry';

import { BetterSqliteDatabase } from './BetterSqliteDatabase';
import { SqliteEntryStore } from './SqliteEntryStore';
import { SqliteFoodStore } from './SqliteFoodStore';
import { SqliteRecipeStore } from './SqliteRecipeStore';

/** A database holding Oats and Skyr, and the two Foods as kept. */
async function withOatsAndSkyr() {
  const db = new BetterSqliteDatabase();
  const foods = new SqliteFoodStore(db);
  await foods.add({ name: 'Oats', macros: { protein: 13, carbohydrate: 56, fat: 6 } });
  await foods.add({ name: 'Skyr', macros: { protein: 11, carbohydrate: 4, fat: 0.2 } });
  const [oats, skyr] = await foods.list();
  return { db, oats: oats!, skyr: skyr! };
}

/** The catalog's Broccoli, per 100 g. */
const BROCCOLI = {
  key: 'F001905',
  name: 'Broccoli',
  macros: { protein: 4, carbohydrate: 1.2, fat: 0.4, fibre: 3.5 },
};

describe('SqliteRecipeStore', () => {
  it('keeps a Recipe with its first Ingredient and gives it back with each Ingredient as it went in', async () => {
    // Given Oats and Skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe is kept with 100 g of oats, and 200 g of skyr is added to it
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);

    // Then it lists once, its Ingredients in the order they went in, each with its Food
    const listed = await recipes.list();
    expect(listed.map(({ id: kept, name }) => [kept, name])).toEqual([[id, 'Chilli']]);
    expect(listed[0]!.ingredients).toEqual([
      { food: { ...oats, tags: undefined }, grams: 100 },
      { food: { ...skyr, tags: undefined }, grams: 200 },
    ]);
  });

  it('keeps a Recipe whose first Ingredient is a Common food, made a Food linked to it', async () => {
    // Given a database with no foods
    const db = new BetterSqliteDatabase();
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe is kept with 200 g of broccoli from the catalog
    await recipes.keep('Stir fry', BROCCOLI, 200);

    // Then Broccoli is a Food linked to F001905, and the Recipe holds 200 g of it
    const broccoli = { id: 1, name: 'Broccoli', macros: BROCCOLI.macros, commonKey: 'F001905' };
    expect(await new SqliteFoodStore(db).list()).toEqual([{ ...broccoli, tags: [] }]);
    const [stirFry] = await recipes.list();
    expect(stirFry!.ingredients.map(({ food, grams }) => [food.id, food.name, grams])).toEqual([
      [1, 'Broccoli', 200],
    ]);
  });

  it('keeps the Recipe with the Food already made from the Common food, making no second one', async () => {
    // Given broccoli logged once from the catalog, so made Food 1
    const db = new BetterSqliteDatabase();
    await new SqliteEntryStore(db).addOfCommonFood(BROCCOLI, 150, '2026-12-16');
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe is kept with 200 g of broccoli from the catalog
    await recipes.keep('Stir fry', BROCCOLI, 200);

    // Then the one Food is kept, and the Recipe holds 200 g of it
    const foods = await new SqliteFoodStore(db).list();
    expect(foods.map(({ id, name }) => [id, name])).toEqual([[1, 'Broccoli']]);
    const [stirFry] = await recipes.list();
    expect(stirFry!.ingredients.map(({ food, grams }) => [food.id, grams])).toEqual([[1, 200]]);
  });

  it('adds a Common food to a kept Recipe, made a Food linked to it', async () => {
    // Given Chilli kept with 100 g of oats
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);

    // When 200 g of broccoli from the catalog is added to it
    await recipes.addIngredient(id, BROCCOLI, 200);

    // Then Broccoli is a Food linked to F001905, after Oats and Skyr, and Chilli holds 200 g of it
    const foods = await new SqliteFoodStore(db).list();
    expect(foods.map(({ id: kept, commonKey }) => [kept, commonKey])).toEqual([
      [3, 'F001905'],
      [oats.id, undefined],
      [2, undefined],
    ]);
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food, grams }) => [food.id, food.name, grams])).toEqual([
      [oats.id, 'Oats', 100],
      [3, 'Broccoli', 200],
    ]);
  });

  it('adds a Common food already in the Recipe as its one line, at the grams last given', async () => {
    // Given Stir fry kept with 200 g of broccoli from the catalog, so made Food 1
    const db = new BetterSqliteDatabase();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Stir fry', BROCCOLI, 200);

    // When 300 g of broccoli from the catalog is added to it
    await recipes.addIngredient(id, BROCCOLI, 300);

    // Then the one Food is kept, and Stir fry holds one line of it, at 300 g
    const foods = await new SqliteFoodStore(db).list();
    expect(foods.map(({ id: kept, name }) => [kept, name])).toEqual([[1, 'Broccoli']]);
    const [stirFry] = await recipes.list();
    expect(stirFry!.ingredients.map(({ food, grams }) => [food.id, grams])).toEqual([[1, 300]]);
  });

  it('refuses a Retired Food as the first Ingredient, keeping no Recipe', async () => {
    // Given Oats, deleted so Retired
    const { db, oats } = await withOatsAndSkyr();
    await new SqliteFoodStore(db).delete(oats.id);
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe is kept with 100 g of them
    const keeping = recipes.keep('Chilli', oats.id, 100);

    // Then it is refused, and nothing was kept
    await expect(keeping).rejects.toThrow('The food is not kept');
    expect(await db.getAllAsync('SELECT id FROM recipes', [])).toEqual([]);
  });

  it('keeps a Food added again as one line, in its place, at the grams last given', async () => {
    // Given a Recipe of 100 g of oats and 200 g of skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);

    // When the oats are added again, at 150 g
    await recipes.addIngredient(id, oats.id, 150);

    // Then the Recipe holds the oats first, at 150 g, and the skyr at 200 g
    const [listed] = await recipes.list();
    expect(listed!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 150],
      ['Skyr', 200],
    ]);
  });

  it.each([0, -5, Number.NaN])(
    'refuses %s g as the first Ingredient, keeping no Recipe',
    async (grams) => {
      // Given Oats
      const { db, oats } = await withOatsAndSkyr();
      const recipes = new SqliteRecipeStore(db);

      // When a Recipe is kept with that many grams of them
      const keeping = recipes.keep('Chilli', oats.id, grams);

      // Then it is refused, and nothing was kept
      await expect(keeping).rejects.toThrow();
      expect(await db.getAllAsync('SELECT id FROM recipes', [])).toEqual([]);
    },
  );

  it('keeps two Recipes kept at once each with its own first Ingredient, listed in order of name', async () => {
    // Given Oats and Skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe of oats and a Recipe of skyr are kept at once
    await Promise.all([recipes.keep('Porridge', oats.id, 80), recipes.keep('Bowl', skyr.id, 150)]);

    // Then there are two, in order of name, each holding only its own Food
    const listed = await recipes.list();
    expect(
      listed.map(({ name, ingredients }) => [
        name,
        ingredients.map(({ food, grams }) => [food.name, grams]),
      ]),
    ).toEqual([
      ['Bowl', [['Skyr', 150]]],
      ['Porridge', [['Oats', 80]]],
    ]);
  });

  it('lists a Recipe Not weighed yet with no Cooked weight and no Food', async () => {
    // Given Oats, and Porridge kept with 80 g of it
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    await recipes.keep('Porridge', oats.id, 80);

    // When the Recipes are listed
    const [porridge] = await recipes.list();

    // Then it has neither, as a Recipe Not weighed yet has
    expect([porridge!.cookedGrams, porridge!.foodId]).toEqual([undefined, undefined]);
  });

  it('refuses a weighed Recipe’s Food as an Ingredient of another Recipe', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g, so a Food
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    const [chilli] = await db.getAllAsync<{ id: number }>(
      "SELECT id FROM foods WHERE name = 'Chilli'",
      [],
    );

    // When a Recipe is kept with 200 g of Chilli
    const keeping = recipes.keep('Chilli bowl', chilli!.id, 200);

    // Then it is refused, as no Recipe holds another, and Chilli is the one Recipe
    await expect(keeping).rejects.toThrow('A recipe is not an ingredient');
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Chilli']);
  });

  it('weighs a Recipe again by rewriting its one Food, never keeping a second (#394)', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g cooked
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    const [first] = await recipes.list();

    // When it is weighed again at 200 g
    await recipes.weigh(id, 200, []);

    // Then there is one Chilli Food, the same one, at the oats' 13 g of protein spread over 200 g, and the Recipe makes 200 g
    const chillis = await db.getAllAsync<{ id: number; protein: number }>(
      "SELECT id, protein FROM foods WHERE name = 'Chilli'",
      [],
    );
    expect(chillis).toEqual([{ id: first!.foodId, protein: 6.5 }]);
    expect((await recipes.list())[0]!.cookedGrams).toBe(200);
  });

  it('makes a weighed Recipe Not weighed yet when an Ingredient’s grams change, keeping its Food and last Cooked weight', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats weighed at 250 g cooked
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    const [weighed] = await recipes.list();

    // When 200 g of skyr goes in (#394)
    await recipes.addIngredient(id, skyr.id, 200);

    // Then it is Not weighed yet, still its Food, its last Cooked weight 250 g
    const [chilli] = await recipes.list();
    expect([chilli!.cookedGrams, chilli!.foodId, chilli!.lastCookedGrams]).toEqual([
      undefined,
      weighed!.foodId,
      250,
    ]);
  });

  it('leaves the Food of a Recipe Not weighed yet out of the Foods offered, until it is weighed again', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats weighed at 250 g
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    const names = async () => (await foods.list()).map(({ name }) => name);

    // When 200 g of skyr goes in, and then it is weighed again at 300 g (#394)
    await recipes.addIngredient(id, skyr.id, 200);
    const changed = await names();
    await recipes.weigh(id, 300, []);

    // Then Chilli was not offered while its figures were the old grams', and is once weighed again
    expect([changed, await names()]).toEqual([
      ['Oats', 'Skyr'],
      ['Chilli', 'Oats', 'Skyr'],
    ]);
  });

  it('gives a Recipe weighed before the Tags of its Food, its grams changed since or not', async () => {
    // Given Oats and Skyr, Chilli of 100 g of oats weighed at 250 g tagged Dinner, and Porridge never weighed
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, ['Dinner']);
    await recipes.keep('Porridge', oats.id, 80);
    const [weighed] = await recipes.list();

    // When skyr goes into Chilli (#394)
    await recipes.addIngredient(id, skyr.id, 200);

    // Then Chilli was and is tagged Dinner, and Porridge has none
    const [changed, porridge] = await recipes.list();
    const names = (tags?: readonly { name: string }[]) => tags?.map(({ name }) => name);
    expect([names(weighed!.tags), names(changed!.tags), names(porridge!.tags)]).toEqual([
      ['Dinner'],
      ['Dinner'],
      undefined,
    ]);
  });

  it('leaves an Entry logged before weighing again at its figures, and gives one logged after the new ones', async () => {
    // Given Oats, Chilli of 100 g of it weighed at 250 g, and 100 g of Chilli logged (132 kcal)
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    const entries = new SqliteEntryStore(db);
    const day = '2026-12-09';
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    const chilli = async () => (await foods.list()).find(({ name }) => name === 'Chilli')!;
    await entries.add(weighedEntry(await chilli(), 100, day));

    // When it is weighed again at 200 g, and 100 g of it logged after (#394)
    await recipes.weigh(1, 200, []);
    await entries.add(weighedEntry(await chilli(), 100, day));

    // Then the first Entry is still 132 kcal, and the second 165 kcal, the oats' 330 over 200 g
    const logged = await entries.listOn(day);
    expect(logged.map(({ calories }) => Math.round(calories))).toEqual([132, 165]);
  });

  it('lists the Retired Ingredient and counts it when weighed (ADR 0018)', async () => {
    // Given Chilli of 100 g of oats and 200 g of skyr, and Skyr then deleted so Retired
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);
    await new SqliteFoodStore(db).delete(skyr.id);

    // When it is weighed at 250 g (#394)
    await recipes.weigh(id, 250, []);

    // Then it still lists the skyr, and its Food holds both foods' protein over 2.5 hundred grams
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food }) => food.name)).toEqual(['Oats', 'Skyr']);
    const [food] = await db.getAllAsync<{ protein: number }>(
      'SELECT protein FROM foods WHERE id = ?',
      [chilli!.foodId!],
    );
    expect(food!.protein).toBeCloseTo((13 + 22) / 2.5, 10);
  });

  it('works a weighed Recipe out again when a Food it holds is corrected, and leaves one not holding it', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g (5.2 g protein per 100 g), and Bowl of 100 g of skyr weighed at 100 g
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    await recipes.weigh(await recipes.keep('Bowl', skyr.id, 100), 100, []);

    // When the oats' protein is corrected from 13 g to 26 g (#395)
    await foods.update(oats.id, { name: 'Oats', macros: { ...oats.macros, protein: 26 } });

    // Then Chilli holds 26 g over 2.5 hundred grams, 10.4 g, and Bowl still skyr's 11 g
    const protein = async (name: string) =>
      (await foods.list()).find((food) => food.name === name)!.macros.protein;
    expect([await protein('Chilli'), await protein('Bowl')]).toEqual([10.4, 11]);
  });

  it('changes neither the Food nor its Recipes, rejects with the refusal, and corrects after, when a Recipe’s write is refused', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, and a database that refuses a change to Chilli's Food alone
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    const [chilli] = await recipes.list();
    await db.execAsync(
      `CREATE TRIGGER refuse BEFORE UPDATE ON foods WHEN OLD.id = ${chilli!.foodId} BEGIN SELECT RAISE(ABORT, 'refused'); END;`,
    );

    // When the oats' protein is corrected from 13 g to 26 g (ADR 0008, #395)
    const correcting = foods.update(oats.id, {
      name: 'Oats',
      macros: { ...oats.macros, protein: 26 },
    });

    // Then it rejects with the refusal, the oats are still 13 g and Chilli 5.2 g, and once allowed both move
    await expect(correcting).rejects.toThrow('refused');
    const protein = async () =>
      (await foods.list()).map(({ name, macros }) => [name, macros.protein]);
    expect(await protein()).toEqual([
      ['Chilli', 5.2],
      ['Oats', 13],
      ['Skyr', 11],
    ]);
    await db.execAsync('DROP TRIGGER refuse;');
    await foods.update(oats.id, { name: 'Oats', macros: { ...oats.macros, protein: 26 } });
    expect(await protein()).toEqual([
      ['Chilli', 10.4],
      ['Oats', 26],
      ['Skyr', 11],
    ]);
  });

  it('leaves every Entry of a Recipe at its figures when a Food it holds is corrected', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, and 100 g of it logged (132 kcal)
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    const entries = new SqliteEntryStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    const chilli = (await foods.list()).find(({ name }) => name === 'Chilli')!;
    await entries.add(weighedEntry(chilli, 100, '2026-12-09'));

    // When the oats' protein is corrected from 13 g to 26 g (#395)
    await foods.update(oats.id, { name: 'Oats', macros: { ...oats.macros, protein: 26 } });

    // Then the Entry is still 132 kcal
    const logged = await entries.listOn('2026-12-09');
    expect(logged.map(({ calories }) => Math.round(calories))).toEqual([132]);
  });

  it('lists no Recipe whose Food was deleted, as Foods no longer shows it', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, and Porridge of 80 g Not weighed yet
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    await recipes.keep('Porridge', oats.id, 80);
    const chilli = (await recipes.list()).find(({ name }) => name === 'Chilli')!;

    // When Chilli's Food is deleted from Foods, so Retired (ADR 0018, #395)
    await new SqliteFoodStore(db).delete(chilli.foodId!);

    // Then only Porridge is listed
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Porridge']);
  });

  it('leaves the Macros of a deleted Recipe’s Food as they were when a Food it holds is corrected', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g (5.2 g protein per 100 g), its Food then deleted from Foods
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, []);
    const [chilli] = await recipes.list();
    await new SqliteFoodStore(db).delete(chilli!.foodId!);

    // When the oats' protein is corrected to 26 g (ADR 0018: a Retired Food keeps its Macros, #395)
    await new SqliteFoodStore(db).update(oats.id, {
      name: 'Oats',
      macros: { ...oats.macros, protein: 26 },
    });

    // Then Chilli's Food still holds 5.2 g
    const [food] = await db.getAllAsync<{ protein: number }>(
      'SELECT protein FROM foods WHERE id = ?',
      [chilli!.foodId!],
    );
    expect(food!.protein).toBe(5.2);
  });

  it('works a Recipe out from both of two Foods it holds when they are corrected at once', async () => {
    // Given Chilli of 100 g of oats and 100 g of skyr weighed at 200 g (12 g protein per 100 g)
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 100);
    await recipes.weigh(id, 200, []);

    // When the oats' protein goes to 23 g and the skyr's to 21 g at once (ADR 0008's amendment: overlapping calls, #395)
    await Promise.all([
      foods.update(oats.id, { name: 'Oats', macros: { ...oats.macros, protein: 23 } }),
      foods.update(skyr.id, { name: 'Skyr', macros: { ...skyr.macros, protein: 21 } }),
    ]);

    // Then Chilli holds both: 44 g over 2 hundred grams, 22 g
    const chilli = (await foods.list()).find(({ name }) => name === 'Chilli')!;
    expect(chilli.macros.protein).toBe(22);
  });

  it('gives a weighed Recipe’s Tags in the order every list of Tags has', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g tagged Lunch and then Dinner
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    await recipes.weigh(await recipes.keep('Chilli', oats.id, 100), 250, ['Lunch', 'Dinner']);

    // When the Recipes are listed
    const [chilli] = await recipes.list();

    // Then its Tags are Dinner and Lunch, as a Food's are
    expect(chilli!.tags?.map(({ name }) => name)).toEqual(['Dinner', 'Lunch']);
  });

  it('keeps a weighed Recipe weighed when an Ingredient is given the grams it had', async () => {
    // Given Oats, and Chilli of 100 g of it weighed at 250 g cooked
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);

    // When the oats are saved at 100 g again (Edit ingredient's Save with nothing changed, #394)
    await recipes.addIngredient(id, oats.id, 100);

    // Then it still makes 250 g
    expect((await recipes.list())[0]!.cookedGrams).toBe(250);
  });

  it('makes a weighed Recipe Not weighed yet when an Ingredient is removed, keeping its last Cooked weight', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats and 200 g of skyr weighed at 250 g cooked
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);
    await recipes.weigh(id, 250, []);

    // When the skyr is taken out (#394)
    await recipes.removeIngredient(id, skyr.id);

    // Then it is Not weighed yet, its last Cooked weight 250 g
    const [chilli] = await recipes.list();
    expect([chilli!.cookedGrams, chilli!.lastCookedGrams]).toEqual([undefined, 250]);
  });

  it('refuses to weigh a Recipe that is not there, saying so, and keeps no Food', async () => {
    // Given Oats and no Recipe
    const { db } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe that does not exist is weighed at 250 g
    const weighing = recipes.weigh(99, 250, []);

    // Then it is refused as not there, and only Oats and Skyr are Foods
    await expect(weighing).rejects.toThrow('The recipe is not there');
    expect(await db.getAllAsync('SELECT id FROM foods', [])).toHaveLength(2);
  });

  it('removes an Ingredient from a Recipe, keeping the others where they were', async () => {
    // Given Oats and Skyr, and Chilli of 100 g of oats and 200 g of skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);

    // When the oats are removed
    await recipes.removeIngredient(id, oats.id);

    // Then Chilli holds the skyr alone
    const [chilli] = await recipes.list();
    expect(chilli!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Skyr', 200],
    ]);
  });

  it('keeps a Recipe whose last Ingredient is removed, listed with its name and no Ingredient', async () => {
    // Given Oats, and Chilli of 100 g of it
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);

    // When its one Ingredient is removed
    await recipes.removeIngredient(id, oats.id);

    // Then Chilli is still a Recipe, with no Ingredient
    expect((await recipes.list()).map(({ name, ingredients }) => [name, ingredients])).toEqual([
      ['Chilli', []],
    ]);
  });

  it('gives an emptied Recipe no Ingredient at all, not an empty one', async () => {
    // Given Oats, and Chilli of 100 g of it, its one Ingredient removed
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    await recipes.removeIngredient(await recipes.keep('Chilli', oats.id, 100), oats.id);

    // When the Recipes are listed
    const [chilli] = await recipes.list();

    // Then Chilli holds no Ingredient, not even an empty one
    expect(chilli!.ingredients).toHaveLength(0);
  });

  it('refuses to weigh a Recipe with no Ingredient left, keeping no Food of it', async () => {
    // Given Oats and Skyr, and Chilli whose one Ingredient, 100 g of oats, was removed
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.removeIngredient(id, oats.id);

    // When it is weighed at 250 g
    const weighing = recipes.weigh(id, 250, []);

    // Then it is refused, and only Oats and Skyr are Foods
    await expect(weighing).rejects.toThrow('an Ingredient');
    expect(await db.getAllAsync('SELECT id FROM foods', [])).toHaveLength(2);
  });

  it('refuses to add an Ingredient to a Recipe that is not there', async () => {
    // Given Oats and no Recipe
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);

    // When 100 g of oats is added to a Recipe that does not exist
    const adding = recipes.addIngredient(99, oats.id, 100);

    // Then it is refused, and no Ingredient was kept
    await expect(adding).rejects.toThrow();
    expect(await db.getAllAsync('SELECT id FROM recipe_ingredients', [])).toEqual([]);
  });

  it.each(['', '   '])('refuses the name %j, keeping no Recipe', async (name) => {
    // Given Oats
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);

    // When a Recipe with that name is kept with 100 g of oats
    const keeping = recipes.keep(name, oats.id, 100);

    // Then it is refused, and nothing was kept
    await expect(keeping).rejects.toThrow('A recipe needs a name');
    expect(await db.getAllAsync('SELECT id FROM recipes', [])).toEqual([]);
  });

  it('weighs a Recipe: keeps a Food of its Macros per 100 g with its Tags, and lists it weighed', async () => {
    // Given Chilli of 100 g of oats and 200 g of skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);

    // When it is weighed at 250 g cooked, tagged Dinner
    await recipes.weigh(id, 250, ['Dinner']);

    // Then a Food named Chilli holds its Ingredients' Macros over 2.5 hundred grams, tagged Dinner,
    // and the Recipe lists its Cooked weight and that Food
    const foods = await new SqliteFoodStore(db).list();
    const chilli = foods.find(({ name }) => name === 'Chilli')!;
    expect(chilli.macros.protein).toBeCloseTo((13 + 22) / 2.5, 10);
    expect(chilli.macros.carbohydrate).toBeCloseTo((56 + 8) / 2.5, 10);
    expect(chilli.macros.fat).toBeCloseTo((6 + 0.4) / 2.5, 10);
    expect(chilli.tags?.map(({ name }) => name)).toEqual(['Dinner']);
    const [listed] = await recipes.list();
    expect([listed!.cookedGrams, listed!.foodId]).toEqual([250, chilli.id]);
  });

  it('gives a Recipe weighed again the Tags it is weighed with, in place of the ones it had', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, tagged Dinner
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, ['Dinner']);

    // When it is weighed again at 200 g, tagged Lunch (#394)
    await recipes.weigh(id, 200, ['Lunch']);

    // Then its Food is tagged Lunch alone
    const foods = await new SqliteFoodStore(db).list();
    const chilli = foods.find(({ name }) => name === 'Chilli')!;
    expect(chilli.tags?.map(({ name }) => name)).toEqual(['Lunch']);
  });

  it.each([
    [
      'foods',
      "CREATE TRIGGER refuse BEFORE INSERT ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'food_tags',
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'recipes',
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps no Food and leaves the Recipe unweighed, rejecting with the refusal, when a write to %s is refused; and weighs after',
    async (_table, refusal) => {
      // Given Chilli of 100 g of oats, and a database that refuses a write to the table
      const { db, oats } = await withOatsAndSkyr();
      const recipes = new SqliteRecipeStore(db);
      const id = await recipes.keep('Chilli', oats.id, 100);
      await db.execAsync(refusal);

      // When it is weighed at 250 g, tagged Dinner
      const weighing = recipes.weigh(id, 250, ['Dinner']);

      // Then it rejects with the refusal, no Food named Chilli is kept and the Recipe is unweighed;
      // once allowed, it weighs
      await expect(weighing).rejects.toThrow('refused');
      const names = async () => (await new SqliteFoodStore(db).list()).map(({ name }) => name);
      expect(await names()).not.toContain('Chilli');
      expect((await recipes.list())[0]!.foodId).toBeUndefined();
      await db.execAsync('DROP TRIGGER refuse;');
      await recipes.weigh(id, 250, ['Dinner']);
      expect(await names()).toContain('Chilli');
    },
  );

  it('links each of two Recipes weighed at once to its own Food', async () => {
    // Given Porridge of oats and Bowl of skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const porridge = await recipes.keep('Porridge', oats.id, 100);
    const bowl = await recipes.keep('Bowl', skyr.id, 150);

    // When both are weighed at once
    await Promise.all([recipes.weigh(porridge, 200, []), recipes.weigh(bowl, 150, [])]);

    // Then each Recipe links the Food of its own name
    const foods = await new SqliteFoodStore(db).list();
    const named = (id: number | undefined) => foods.find((food) => food.id === id)?.name;
    const listed = await recipes.list();
    expect(listed.map(({ name, foodId }) => [name, named(foodId)])).toEqual([
      ['Bowl', 'Bowl'],
      ['Porridge', 'Porridge'],
    ]);
  });

  it('renames a weighed Recipe’s Food with it, keeping it weighed', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);

    // When it is renamed Beef chilli (#394)
    await recipes.rename(id, 'Beef chilli');

    // Then its Food is Beef chilli too, and it still makes 250 g
    const [chilli] = await recipes.list();
    const [food] = await db.getAllAsync<{ name: string }>('SELECT name FROM foods WHERE id = ?', [
      chilli!.foodId!,
    ]);
    expect([food!.name, chilli!.cookedGrams]).toEqual(['Beef chilli', 250]);
  });

  it('renames a kept Recipe, and refuses a blank name, keeping the one it had', async () => {
    // Given Chilli kept with 100 g of oats
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);

    // When it is renamed Beef chilli, and then to a name of spaces
    await recipes.rename(id, 'Beef chilli');
    const blanking = recipes.rename(id, '   ');

    // Then the blank name is refused, and it is Beef chilli
    await expect(blanking).rejects.toThrow('A recipe needs a name');
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Beef chilli']);
  });

  it('refuses to add a Retired Food, leaving the Recipe as it was', async () => {
    // Given a Recipe of 100 g of oats, and Skyr then deleted so Retired
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await new SqliteFoodStore(db).delete(skyr.id);

    // When 200 g of skyr is added
    const adding = recipes.addIngredient(id, skyr.id, 200);

    // Then it is refused, and the Recipe holds the oats alone
    await expect(adding).rejects.toThrow('The food is not kept');
    const [listed] = await recipes.list();
    expect(listed!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 100],
    ]);
  });

  it.each([
    [
      'recipes',
      "CREATE TRIGGER refuse BEFORE INSERT ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'recipe_ingredients',
      "CREATE TRIGGER refuse BEFORE INSERT ON recipe_ingredients BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps nothing, and rejects with the refusal, when a write to %s is refused',
    async (_table, refusal) => {
      // Given Oats, and a database that refuses a write to the table
      const { db, oats } = await withOatsAndSkyr();
      const recipes = new SqliteRecipeStore(db);
      await db.execAsync(refusal);

      // When a Recipe is kept with 100 g of oats
      const keeping = recipes.keep('Chilli', oats.id, 100);

      // Then it rejects with the refusal, and no Recipe and no Ingredient was kept
      await expect(keeping).rejects.toThrow('refused');
      expect(await db.getAllAsync('SELECT id FROM recipes', [])).toEqual([]);
      expect(await db.getAllAsync('SELECT id FROM recipe_ingredients', [])).toEqual([]);
    },
  );

  it.each([
    [
      'the grams',
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipe_ingredients BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'the line',
      "CREATE TRIGGER refuse BEFORE INSERT ON recipe_ingredients BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'changes nothing, rejects with the refusal, and adds after, when writing %s is refused',
    async (_write, refusal) => {
      // Given a Recipe of 100 g of oats, and a database that refuses that write
      const { db, oats } = await withOatsAndSkyr();
      const recipes = new SqliteRecipeStore(db);
      const id = await recipes.keep('Chilli', oats.id, 100);
      await db.execAsync(refusal);

      // When 150 g of oats is added
      const adding = recipes.addIngredient(id, oats.id, 150);

      // Then it rejects with the refusal, the oats stay at 100 g, and once allowed an add is kept
      await expect(adding).rejects.toThrow('refused');
      const ingredients = async () =>
        (await recipes.list())[0]!.ingredients.map(({ food, grams }) => [food.name, grams]);
      expect(await ingredients()).toEqual([['Oats', 100]]);
      await db.execAsync('DROP TRIGGER refuse;');
      await recipes.addIngredient(id, oats.id, 150);
      expect(await ingredients()).toEqual([['Oats', 150]]);
    },
  );

  it('changes the grams of a Retired Ingredient already in the Recipe, which is no adding of it', async () => {
    // Given Chilli of 100 g of oats and 200 g of skyr, and Skyr then deleted so Retired
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);
    await new SqliteFoodStore(db).delete(skyr.id);

    // When the skyr is saved at 150 g (Edit ingredient's Save, ADR 0018, #394)
    await recipes.addIngredient(id, skyr.id, 150);

    // Then the skyr is at 150 g
    const [listed] = await recipes.list();
    expect(listed!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 100],
      ['Skyr', 150],
    ]);
  });

  it('keeps one line at the grams given last, when one Food is added twice at once', async () => {
    // Given a Recipe of 100 g of oats, and Skyr
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);

    // When 150 g and then 200 g of skyr are added at once
    await Promise.all([
      recipes.addIngredient(id, skyr.id, 150),
      recipes.addIngredient(id, skyr.id, 200),
    ]);

    // Then the skyr is one line, at 200 g
    const [listed] = await recipes.list();
    expect(listed!.ingredients.map(({ food, grams }) => [food.name, grams])).toEqual([
      ['Oats', 100],
      ['Skyr', 200],
    ]);
  });

  it('keeps a Recipe of a database made before weighing, Not weighed yet, and weighs it', async () => {
    // Given a phone's database as it was made before a Recipe could be weighed, holding Chilli of 100 g of oats
    const db = new BetterSqliteDatabase();
    await db.execAsync(`
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
        carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT,
        retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
      );
      CREATE TABLE recipes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
      CREATE TABLE recipe_ingredients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipe_id INTEGER NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
        food_id INTEGER NOT NULL REFERENCES foods (id),
        grams REAL NOT NULL CHECK (grams > 0),
        UNIQUE (recipe_id, food_id)
      );
      INSERT INTO foods (name, protein, carbohydrate, fat) VALUES ('Oats', 13, 56, 6);
      INSERT INTO recipes (name) VALUES ('Chilli');
      INSERT INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (1, 1, 100);
    `);
    const recipes = new SqliteRecipeStore(db);

    // When the Recipes are listed, and Chilli is weighed at 250 g
    const before = await recipes.list();
    await recipes.weigh(1, 250, []);

    // Then Chilli was kept Not weighed yet, with its oats, and is now weighed at 250 g
    expect(
      before.map(({ name, cookedGrams, ingredients }) => [name, cookedGrams, ingredients.length]),
    ).toEqual([['Chilli', undefined, 1]]);
    expect((await recipes.list())[0]!.cookedGrams).toBe(250);
  });

  it('reads a database made before weighing from two calls made at once, as a page opening makes them', async () => {
    // Given a database made before weighing, its recipes table without the weighing's columns
    const db = new BetterSqliteDatabase();
    await db.execAsync(
      'CREATE TABLE recipes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);',
    );
    const recipes = new SqliteRecipeStore(db);

    // When two reads are made at once
    const reading = Promise.all([recipes.list(), recipes.list()]);

    // Then both are read, empty
    await expect(reading).resolves.toEqual([[], []]);
  });

  it('keeps a database made before weighing as it was when its migration fails part way, rejecting with the fault', async () => {
    // Given a database made before weighing, with no barcode index and two foods that share a barcode
    const db = new BetterSqliteDatabase();
    await db.execAsync(`
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
        carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT,
        retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
      );
      CREATE TABLE recipes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr', 11, 4, 0.2, '5711953068881');
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr again', 11, 4, 0.2, '5711953068881');
    `);

    // When the Recipes are read, and the barcode's index cannot be made
    const reading = new SqliteRecipeStore(db).list();

    // Then the read fails with that fault, and the recipes table has no column added
    await expect(reading).rejects.toThrow('UNIQUE constraint failed');
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(recipes)', []);
    expect(columns.map(({ name }) => name)).toEqual(['id', 'name']);
  });

  it('keeps its Food, lists no Recipe, and keeps one made of that Food, on a database made before Recipes', async () => {
    // Given a phone's database as it was made before Recipes, holding Skyr
    const db = new BetterSqliteDatabase();
    await db.execAsync(`
      CREATE TABLE foods (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
        carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT
      );
      INSERT INTO foods (name, protein, carbohydrate, fat) VALUES ('Skyr', 11, 4, 0.2);
    `);
    const recipes = new SqliteRecipeStore(db);

    // When the Recipes are listed, and one is kept with 150 g of skyr
    const before = await recipes.list();
    await recipes.keep('Bowl', 1, 150);

    // Then there were none, the Food is kept, and the Recipe holds it
    expect(before).toEqual([]);
    expect((await new SqliteFoodStore(db).list()).map(({ name }) => name)).toEqual(['Skyr']);
    expect(
      (await recipes.list()).map(({ name, ingredients }) => [
        name,
        ingredients.map(({ food, grams }) => [food.name, grams]),
      ]),
    ).toEqual([['Bowl', [['Skyr', 150]]]]);
  });

  it('deletes a Recipe Not weighed yet, keeping the other', async () => {
    // Given Chilli of 100 g of oats and Bowl of 150 g of skyr, neither weighed
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const chilli = await recipes.keep('Chilli', oats.id, 100);
    await recipes.keep('Bowl', skyr.id, 150);

    // When Chilli is deleted
    await recipes.delete(chilli);

    // Then only Bowl is listed
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Bowl']);
  });

  it('retires the Food a Recipe was weighed as, when it is deleted Not weighed yet again', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, then 200 g of skyr put in, so Not weighed yet
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    await recipes.addIngredient(id, skyr.id, 200);

    // When Chilli is deleted
    await recipes.delete(id);

    // Then its Food is not offered as a Food of its own
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Oats', 'Skyr']);
  });
});

describe('delete on a Recipe weighed before', () => {
  it('changes nothing, rejects with the refusal, and deletes after, when deleting the Recipe is refused', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, then 200 g of skyr put in, and a database that refuses to delete a Recipe
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const foods = new SqliteFoodStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    await recipes.addIngredient(id, skyr.id, 200);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE DELETE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When Chilli is deleted
    const deleting = recipes.delete(id);

    // Then it rejects with the refusal, Chilli stays, and weighed again its Food is offered; once allowed it goes
    await expect(deleting).rejects.toThrow('refused');
    expect((await recipes.list()).map(({ name }) => name)).toEqual(['Chilli']);
    await recipes.weigh(id, 300, []);
    expect((await foods.list()).map(({ name }) => name)).toEqual(['Chilli', 'Oats', 'Skyr']);
    await db.execAsync('DROP TRIGGER refuse;');
    await recipes.delete(id);
    expect(await recipes.list()).toEqual([]);
  });
});

describe('removeIngredient on a weighed Recipe', () => {
  it('changes nothing, rejects with the refusal, and removes after, when making it Not weighed yet is refused', async () => {
    // Given Chilli of 100 g of oats and 200 g of skyr weighed at 250 g, and a database that refuses a change to a Recipe
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);
    await recipes.weigh(id, 250, []);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When the skyr is taken out
    const removing = recipes.removeIngredient(id, skyr.id);

    // Then it rejects with the refusal, the skyr stays and Chilli is still weighed, and once allowed the skyr goes
    await expect(removing).rejects.toThrow('refused');
    const chilli = async () => {
      const [recipe] = await recipes.list();
      return [recipe!.ingredients.map(({ food }) => food.name), recipe!.cookedGrams];
    };
    expect(await chilli()).toEqual([['Oats', 'Skyr'], 250]);
    await db.execAsync('DROP TRIGGER refuse;');
    await recipes.removeIngredient(id, skyr.id);
    expect(await chilli()).toEqual([['Oats'], undefined]);
  });
});

describe('addIngredient on a weighed Recipe', () => {
  it('changes nothing, rejects with the refusal, and adds after, when making it Not weighed yet is refused', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, and a database that refuses a change to a Recipe
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When 200 g of skyr goes in
    const adding = recipes.addIngredient(id, skyr.id, 200);

    // Then it rejects with the refusal, Chilli is still the oats alone and weighed, and once allowed the skyr goes in
    await expect(adding).rejects.toThrow('refused');
    const chilli = async () => {
      const [recipe] = await recipes.list();
      return [recipe!.ingredients.map(({ food }) => food.name), recipe!.cookedGrams];
    };
    expect(await chilli()).toEqual([['Oats'], 250]);
    await db.execAsync('DROP TRIGGER refuse;');
    await recipes.addIngredient(id, skyr.id, 200);
    expect(await chilli()).toEqual([['Oats', 'Skyr'], undefined]);
  });
});

describe('rename on a weighed Recipe', () => {
  it('changes nothing, rejects with the refusal, and renames after, when renaming its Food is refused', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, and a database that refuses a change to a Food
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When it is renamed Beef chilli
    const renaming = recipes.rename(id, 'Beef chilli');

    // Then it rejects with the refusal, the Recipe is still Chilli, and once allowed both are Beef chilli
    await expect(renaming).rejects.toThrow('refused');
    const names = async () => {
      const [recipe] = await recipes.list();
      const [food] = await db.getAllAsync<{ name: string }>('SELECT name FROM foods WHERE id = ?', [
        recipe!.foodId!,
      ]);
      return [recipe!.name, food!.name];
    };
    expect(await names()).toEqual(['Chilli', 'Chilli']);
    await db.execAsync('DROP TRIGGER refuse;');
    await recipes.rename(id, 'Beef chilli');
    expect(await names()).toEqual(['Beef chilli', 'Beef chilli']);
  });
});

/** A phone's database as it was made before a Recipe could be weighed again, holding Oats and Chilli of 100 g of it weighed at 250 g. */
async function madeBeforeWeighingAgain(extra = '') {
  const db = new BetterSqliteDatabase();
  await db.execAsync(`
    CREATE TABLE foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, protein REAL NOT NULL,
      carbohydrate REAL NOT NULL, fat REAL NOT NULL, fibre REAL, alcohol REAL, barcode TEXT,
      retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1))
    );
    CREATE TABLE recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
      cooked_grams REAL CHECK (cooked_grams > 0), food_id INTEGER REFERENCES foods (id)
    );
    CREATE TABLE recipe_ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
      food_id INTEGER NOT NULL REFERENCES foods (id),
      grams REAL NOT NULL CHECK (grams > 0),
      UNIQUE (recipe_id, food_id)
    );
    INSERT INTO foods (name, protein, carbohydrate, fat) VALUES ('Oats', 13, 56, 6);
    INSERT INTO foods (name, protein, carbohydrate, fat) VALUES ('Chilli', 5.2, 22.4, 2.4);
    INSERT INTO recipes (name, cooked_grams, food_id) VALUES ('Chilli', 250, 2);
    INSERT INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (1, 1, 100);
    ${extra}
  `);
  return db;
}

describe('a database made before weighing again', () => {
  it('keeps its weighed Recipe weighed, and makes it Not weighed yet with its last Cooked weight when its grams change', async () => {
    // Given a database made before weighing again, holding Chilli weighed at 250 g
    const db = await madeBeforeWeighingAgain();
    const recipes = new SqliteRecipeStore(db);

    // When the Recipes are listed, and then the oats go to 120 g
    const [before] = await recipes.list();
    await recipes.addIngredient(1, 1, 120);

    // Then Chilli was weighed at 250 g, and is now Not weighed yet with 250 g its last
    const [after] = await recipes.list();
    expect([before!.cookedGrams, after!.cookedGrams, after!.lastCookedGrams]).toEqual([
      250,
      undefined,
      250,
    ]);
  });

  it('is read by two calls made at once, as a page opening makes them', async () => {
    // Given a database made before weighing again
    const db = await madeBeforeWeighingAgain();
    const recipes = new SqliteRecipeStore(db);

    // When two reads are made at once
    const reading = Promise.all([recipes.list(), recipes.list()]);

    // Then both are read, each with Chilli
    const read = await reading;
    expect(read.map((list) => list.map(({ name }) => name))).toEqual([['Chilli'], ['Chilli']]);
  });

  it('stays as it was when its migration fails part way, rejecting with the fault', async () => {
    // Given a database made before weighing again, with two foods that share a barcode and no index on it
    const db = await madeBeforeWeighingAgain(`
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr', 11, 4, 0.2, '5711953068881');
      INSERT INTO foods (name, protein, carbohydrate, fat, barcode) VALUES ('Skyr again', 11, 4, 0.2, '5711953068881');
    `);

    // When the Recipes are read, and the barcode's index cannot be made
    const reading = new SqliteRecipeStore(db).list();

    // Then the read fails with that fault, and the recipes table has no column added
    await expect(reading).rejects.toThrow('UNIQUE constraint failed');
    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(recipes)', []);
    expect(columns.map(({ name }) => name)).toEqual(['id', 'name', 'cooked_grams', 'food_id']);
  });
});

describe('keep of a Common food', () => {
  it.each([
    [
      'its Food',
      "CREATE TRIGGER refuse BEFORE INSERT ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'the Recipe',
      "CREATE TRIGGER refuse BEFORE INSERT ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'its Ingredient',
      "CREATE TRIGGER refuse BEFORE INSERT ON recipe_ingredients BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'keeps neither the Food nor the Recipe, rejecting with the refusal, when keeping is refused at %s; and keeps after',
    async (_write, refusal) => {
      // Given a database with no foods, which refuses that write
      const db = new BetterSqliteDatabase();
      const recipes = new SqliteRecipeStore(db);
      await recipes.list();
      await db.execAsync(refusal);

      // When a Recipe is kept with 200 g of broccoli from the catalog
      const keeping = recipes.keep('Stir fry', BROCCOLI, 200);

      // Then it rejects with the refusal, and no Food or Recipe is kept; once allowed, both are
      await expect(keeping).rejects.toThrow('refused');
      const kept = async () => [
        (await new SqliteFoodStore(db).list()).map(({ name }) => name),
        (await recipes.list()).map(({ name }) => name),
      ];
      expect(await kept()).toEqual([[], []]);
      await db.execAsync('DROP TRIGGER refuse;');
      await recipes.keep('Stir fry', BROCCOLI, 200);
      expect(await kept()).toEqual([['Broccoli'], ['Stir fry']]);
    },
  );
});

describe('addIngredient of a Common food', () => {
  it.each([
    [
      'its Food',
      "CREATE TRIGGER refuse BEFORE INSERT ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'its Ingredient',
      "CREATE TRIGGER refuse BEFORE INSERT ON recipe_ingredients BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'making the Recipe Not weighed yet',
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'makes no Food and changes no Recipe, rejecting with the refusal, when adding is refused at %s; and adds after',
    async (_write, refusal) => {
      // Given Chilli of 100 g of oats weighed at 250 g, and a database that refuses that write
      const { db, oats } = await withOatsAndSkyr();
      const recipes = new SqliteRecipeStore(db);
      const id = await recipes.keep('Chilli', oats.id, 100);
      await recipes.weigh(id, 250, []);
      await db.execAsync(refusal);

      // When 200 g of broccoli from the catalog is added to it
      const adding = recipes.addIngredient(id, BROCCOLI, 200);

      // Then it rejects with the refusal, no Broccoli is a Food, and Chilli is still oats weighed at 250 g;
      // once allowed, Broccoli is a Food in Chilli, Not weighed yet
      await expect(adding).rejects.toThrow('refused');
      const state = async () => {
        const [chilli] = await recipes.list();
        const foods = await new SqliteFoodStore(db).list();
        return [
          foods.some(({ name }) => name === 'Broccoli'),
          chilli!.ingredients.map(({ food }) => food.name),
          chilli!.cookedGrams,
        ];
      };
      expect(await state()).toEqual([false, ['Oats'], 250]);
      await db.execAsync('DROP TRIGGER refuse;');
      await recipes.addIngredient(id, BROCCOLI, 200);
      expect(await state()).toEqual([true, ['Oats', 'Broccoli'], undefined]);
    },
  );
});

describe('#394 transactions', () => {
  it.each([
    [
      'its Food',
      "CREATE TRIGGER refuse BEFORE UPDATE ON foods BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'its Tags',
      "CREATE TRIGGER refuse BEFORE DELETE ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'a new Tag',
      "CREATE TRIGGER refuse BEFORE INSERT ON tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'its link to a Tag',
      "CREATE TRIGGER refuse BEFORE INSERT ON food_tags BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
    [
      'the Recipe',
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    ],
  ])(
    'changes nothing, rejects with the refusal, and weighs after, when weighing again is refused at %s',
    async (_write, refusal) => {
      // Given Chilli of 100 g of oats weighed at 250 g tagged Dinner, and a database that refuses that write
      const { db, oats } = await withOatsAndSkyr();
      const recipes = new SqliteRecipeStore(db);
      const id = await recipes.keep('Chilli', oats.id, 100);
      await recipes.weigh(id, 250, ['Dinner']);
      await db.execAsync(refusal);

      // When it is weighed again at 200 g, tagged Lunch
      const weighing = recipes.weigh(id, 200, ['Lunch']);

      // Then it rejects with the refusal, it still makes 250 g at 5.2 g protein tagged Dinner, and once allowed it is weighed again
      await expect(weighing).rejects.toThrow('refused');
      const state = async () => {
        const [chilli] = await recipes.list();
        const [food] = await db.getAllAsync<{ protein: number }>(
          'SELECT protein FROM foods WHERE id = ?',
          [chilli!.foodId!],
        );
        return [chilli!.cookedGrams, food!.protein, chilli!.tags?.map(({ name }) => name)];
      };
      expect(await state()).toEqual([250, 5.2, ['Dinner']]);
      await db.execAsync('DROP TRIGGER refuse;');
      await recipes.weigh(id, 200, ['Lunch']);
      expect(await state()).toEqual([200, 6.5, ['Lunch']]);
    },
  );

  it('changes nothing, rejects with the refusal, and renames after, when renaming the Recipe is refused', async () => {
    // Given Chilli of 100 g of oats weighed at 250 g, and a database that refuses a change to a Recipe
    const { db, oats } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.weigh(id, 250, []);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE UPDATE ON recipes BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When it is renamed Beef chilli
    const renaming = recipes.rename(id, 'Beef chilli');

    // Then it rejects with the refusal, both are still Chilli, and once allowed both are Beef chilli
    await expect(renaming).rejects.toThrow('refused');
    const names = async () => {
      const [recipe] = await recipes.list();
      const [food] = await db.getAllAsync<{ name: string }>('SELECT name FROM foods WHERE id = ?', [
        recipe!.foodId!,
      ]);
      return [recipe!.name, food!.name];
    };
    expect(await names()).toEqual(['Chilli', 'Chilli']);
    await db.execAsync('DROP TRIGGER refuse;');
    await recipes.rename(id, 'Beef chilli');
    expect(await names()).toEqual(['Beef chilli', 'Beef chilli']);
  });

  it('changes nothing, rejects with the refusal, and removes after, when taking the Ingredient out is refused', async () => {
    // Given Chilli of 100 g of oats and 200 g of skyr weighed at 250 g, and a database that refuses taking an Ingredient out
    const { db, oats, skyr } = await withOatsAndSkyr();
    const recipes = new SqliteRecipeStore(db);
    const id = await recipes.keep('Chilli', oats.id, 100);
    await recipes.addIngredient(id, skyr.id, 200);
    await recipes.weigh(id, 250, []);
    await db.execAsync(
      "CREATE TRIGGER refuse BEFORE DELETE ON recipe_ingredients BEGIN SELECT RAISE(ABORT, 'refused'); END;",
    );

    // When the skyr is taken out
    const removing = recipes.removeIngredient(id, skyr.id);

    // Then it rejects with the refusal, the skyr stays and Chilli is still weighed, and once allowed the skyr goes
    await expect(removing).rejects.toThrow('refused');
    const chilli = async () => {
      const [recipe] = await recipes.list();
      return [recipe!.ingredients.map(({ food }) => food.name), recipe!.cookedGrams];
    };
    expect(await chilli()).toEqual([['Oats', 'Skyr'], 250]);
    await db.execAsync('DROP TRIGGER refuse;');
    await recipes.removeIngredient(id, skyr.id);
    expect(await chilli()).toEqual([['Oats'], undefined]);
  });
});
