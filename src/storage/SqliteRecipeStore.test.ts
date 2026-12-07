import { BetterSqliteDatabase } from './BetterSqliteDatabase';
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
});
