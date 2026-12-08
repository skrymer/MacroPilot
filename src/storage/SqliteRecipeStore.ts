import { inNameOrder, isFoodName, type Food } from '@/domain/food';
import { ingredient, isKept, type Recipe } from '@/domain/recipe';

import type { RecipeStore } from './RecipeStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';
import { foodOfRow, type Row as FoodRow } from './SqliteFoodStore';

/** An Ingredient's row joined to its Recipe and its Food. */
type Row = FoodRow & { recipe_id: number; recipe: string; grams: number };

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
  return foodOfRow(offered);
}

export class SqliteRecipeStore implements RecipeStore {
  constructor(private readonly db: SqlDatabase) {}

  async keep(name: string, foodId: number, grams: number): Promise<number> {
    const db = await withSchema(this.db);
    // The Recipe and its first Ingredient are kept together or not at all.
    let id = 0;
    await db.withTransactionAsync(async (tx) => {
      const first = ingredient(await offeredFood(tx, foodId), grams);
      // A Recipe is kept with a name and one Ingredient, as the domain judges it.
      if (!isKept(name, [first])) throw new Error('A recipe needs a name');
      await tx.runAsync('INSERT INTO recipes (name) VALUES (?)', [name]);
      const [kept] = await tx.getAllAsync<{ id: number }>('SELECT last_insert_rowid() AS id', []);
      id = kept!.id;
      await tx.runAsync(
        'INSERT INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (?, ?, ?)',
        [id, first.food.id, first.grams],
      );
    });
    return id;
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

  async rename(recipeId: number, name: string): Promise<void> {
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    const db = await withSchema(this.db);
    await db.runAsync('UPDATE recipes SET name = ? WHERE id = ?', [name, recipeId]);
  }

  async list(): Promise<Recipe[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<Row>(
      `SELECT r.id AS recipe_id, r.name AS recipe, i.grams, f.id, f.name, f.protein, f.carbohydrate,
              f.fat, f.fibre, f.alcohol, f.barcode
         FROM recipes r
         JOIN recipe_ingredients i ON i.recipe_id = r.id
         JOIN foods f ON f.id = i.food_id
        ORDER BY r.id, i.id`,
      [],
    );
    const byRecipe = new Map<number, Recipe>();
    for (const row of rows) {
      const recipe = byRecipe.get(row.recipe_id) ?? {
        id: row.recipe_id,
        name: row.recipe,
        ingredients: [],
      };
      recipe.ingredients.push({ food: foodOfRow(row), grams: row.grams });
      byRecipe.set(row.recipe_id, recipe);
    }
    return inNameOrder([...byRecipe.values()]);
  }
}
