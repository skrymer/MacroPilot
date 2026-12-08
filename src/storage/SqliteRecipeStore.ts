import { inNameOrder, isFoodName, type Food } from '@/domain/food';
import { ingredient, isKept, weighedMacros, type Recipe } from '@/domain/recipe';

import type { RecipeStore } from './RecipeStore';
import { withSchema } from './schema';
import { inTransaction, type SqlDatabase, type SqlStatements } from './SqlDatabase';
import { foodOfRow, insertFood, type Row as FoodRow } from './SqliteFoodStore';

/** An Ingredient's row joined to its Recipe and its Food. */
type Row = FoodRow & {
  recipe_id: number;
  recipe: string;
  grams: number;
  cooked_grams: number | null;
  food_id: number | null;
};

/**
 * Each Ingredient's row of the Recipes `where` picks, with its Food, Retired ones too; a Recipe with no
 * Ingredient left is one row with no Food (#393).
 */
const INGREDIENTS = `SELECT r.id AS recipe_id, r.name AS recipe, r.cooked_grams, r.food_id, i.grams,
       f.id, f.name, f.protein, f.carbohydrate, f.fat, f.fibre, f.alcohol, f.barcode
  FROM recipes r
  LEFT JOIN recipe_ingredients i ON i.recipe_id = r.id
  LEFT JOIN foods f ON f.id = i.food_id`;

/**
 * The Food, when it is offered: a Retired Food is not written to, and one deleted meanwhile is
 * refused where it is put in.
 */
async function offeredFood(tx: SqlStatements, foodId: number): Promise<Food> {
  const [offered] = await tx.getAllAsync<FoodRow>(
    'SELECT * FROM foods WHERE id = ? AND retired = 0',
    [foodId],
  );
  if (!offered) throw new Error('The food is not kept');
  // A weighed Recipe is a Food, and never an Ingredient: no Recipe holds another (CONTEXT.md, *Ingredient*).
  const [recipe] = await tx.getAllAsync('SELECT 1 FROM recipes WHERE food_id = ? LIMIT 1', [
    foodId,
  ]);
  if (recipe) throw new Error('A recipe is not an ingredient');
  return foodOfRow(offered);
}

export class SqliteRecipeStore implements RecipeStore {
  constructor(private readonly db: SqlDatabase) {}

  async keep(name: string, foodId: number, grams: number): Promise<number> {
    // The Recipe and its first Ingredient are kept together or not at all.
    return inTransaction(await withSchema(this.db), async (tx) => {
      const first = ingredient(await offeredFood(tx, foodId), grams);
      // A Recipe is kept with a name and one Ingredient, as the domain judges it.
      if (!isKept(name, [first])) throw new Error('A recipe needs a name');
      await tx.runAsync('INSERT INTO recipes (name) VALUES (?)', [name]);
      const [kept] = await tx.getAllAsync<{ id: number }>('SELECT last_insert_rowid() AS id', []);
      await tx.runAsync(
        'INSERT INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (?, ?, ?)',
        [kept!.id, first.food.id, first.grams],
      );
      return kept!.id;
    });
  }

  async addIngredient(recipeId: number, foodId: number, grams: number): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      // Judged as the first Ingredient is, by the domain.
      const added = ingredient(await offeredFood(tx, foodId), grams);
      // A Food already in the Recipe keeps its place and takes the grams last given.
      await tx.runAsync(
        'UPDATE recipe_ingredients SET grams = ? WHERE recipe_id = ? AND food_id = ?',
        [added.grams, recipeId, added.food.id],
      );
      await tx.runAsync(
        'INSERT OR IGNORE INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (?, ?, ?)',
        [recipeId, added.food.id, added.grams],
      );
    });
  }

  async removeIngredient(recipeId: number, foodId: number): Promise<void> {
    const db = await withSchema(this.db);
    await db.runAsync('DELETE FROM recipe_ingredients WHERE recipe_id = ? AND food_id = ?', [
      recipeId,
      foodId,
    ]);
  }

  async rename(recipeId: number, name: string): Promise<void> {
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    const db = await withSchema(this.db);
    await db.runAsync('UPDATE recipes SET name = ? WHERE id = ?', [name, recipeId]);
  }

  async weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void> {
    const db = await withSchema(this.db);
    // The Food, its Tags, and the Recipe's weight and link are kept together or not at all.
    await db.withTransactionAsync(async (tx) => {
      const rows = await tx.getAllAsync<Row>(`${INGREDIENTS} WHERE r.id = ? ORDER BY i.id`, [
        recipeId,
      ]);
      // A Recipe is kept with an Ingredient, so one with no rows is not there.
      const [first] = rows;
      if (!first) throw new Error('The recipe is not there');
      // Weighed once, a Recipe is its Food: a second weighing would keep a second Food of it.
      if (first.food_id !== null) throw new Error('The recipe is weighed already');
      // A Recipe with no Ingredient left is one row with no Food, and has none to weigh.
      const ingredients = rows
        .filter((row) => row.id !== null)
        .map((row) => ({ food: foodOfRow(row), grams: row.grams }));
      const macros = weighedMacros(ingredients, cookedGrams);
      const foodId = await insertFood(tx, { name: first.recipe, macros }, tagNames);
      await tx.runAsync('UPDATE recipes SET cooked_grams = ?, food_id = ? WHERE id = ?', [
        cookedGrams,
        foodId,
        recipeId,
      ]);
    });
  }

  async list(): Promise<Recipe[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<Row>(`${INGREDIENTS} ORDER BY r.id, i.id`, []);
    const byRecipe = new Map<number, Recipe>();
    for (const row of rows) {
      const kept = { id: row.recipe_id, name: row.recipe, ingredients: [] };
      // Weighed, a Recipe has its Cooked weight and its Food, written together by `weigh`.
      const recipe: Recipe =
        byRecipe.get(row.recipe_id) ??
        (row.food_id === null
          ? kept
          : { ...kept, cookedGrams: row.cooked_grams!, foodId: row.food_id });
      if (row.id !== null) recipe.ingredients.push({ food: foodOfRow(row), grams: row.grams });
      byRecipe.set(row.recipe_id, recipe);
    }
    return inNameOrder([...byRecipe.values()]);
  }
}
