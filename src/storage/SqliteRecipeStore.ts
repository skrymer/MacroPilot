import { inNameOrder, isFoodName, type Food } from '@/domain/food';
import type { Recipe } from '@/domain/recipe';

import type { RecipeStore } from './RecipeStore';
import { withSchema } from './schema';
import type { SqlDatabase } from './SqlDatabase';

type Row = {
  recipe_id: number;
  recipe: string;
  grams: number;
  id: number;
  name: string;
  protein: number;
  carbohydrate: number;
  fat: number;
  fibre: number | null;
  alcohol: number | null;
  barcode: string | null;
};

export class SqliteRecipeStore implements RecipeStore {
  constructor(private readonly db: SqlDatabase) {}

  async keep(name: string, foodId: number, grams: number): Promise<number> {
    // A Recipe is kept with a name and one Ingredient (CONTEXT.md, *Recipe*).
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    const db = await withSchema(this.db);
    // The Recipe and its first Ingredient are kept together or not at all.
    let id = 0;
    await db.withTransactionAsync(async (tx) => {
      const offered = await tx.getAllAsync('SELECT id FROM foods WHERE id = ? AND retired = 0', [
        foodId,
      ]);
      if (offered.length === 0) throw new Error('The food is not kept');
      await tx.runAsync('INSERT INTO recipes (name) VALUES (?)', [name]);
      const [kept] = await tx.getAllAsync<{ id: number }>('SELECT last_insert_rowid() AS id', []);
      id = kept!.id;
      await tx.runAsync(
        'INSERT INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (?, ?, ?)',
        [id, foodId, grams],
      );
    });
    return id;
  }

  async addIngredient(recipeId: number, foodId: number, grams: number): Promise<void> {
    const db = await withSchema(this.db);
    // The Food is checked where it is put in, so one deleted meanwhile is not.
    await db.withTransactionAsync(async (tx) => {
      const offered = await tx.getAllAsync('SELECT id FROM foods WHERE id = ? AND retired = 0', [
        foodId,
      ]);
      if (offered.length === 0) throw new Error('The food is not kept');
      // A Food already in the Recipe keeps its place and takes the grams last given.
      await tx.runAsync(
        'UPDATE recipe_ingredients SET grams = ? WHERE recipe_id = ? AND food_id = ?',
        [grams, recipeId, foodId],
      );
      await tx.runAsync(
        'INSERT OR IGNORE INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (?, ?, ?)',
        [recipeId, foodId, grams],
      );
    });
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
    const recipes: Recipe[] = [];
    for (const row of rows) {
      let recipe = recipes.find(({ id }) => id === row.recipe_id);
      if (!recipe) {
        recipe = { id: row.recipe_id, name: row.recipe, ingredients: [] };
        recipes.push(recipe);
      }
      const food: Food = {
        id: row.id,
        name: row.name,
        macros: {
          protein: row.protein,
          carbohydrate: row.carbohydrate,
          fat: row.fat,
          fibre: row.fibre ?? undefined,
          alcohol: row.alcohol ?? undefined,
        },
        barcode: row.barcode ?? undefined,
      };
      recipe.ingredients.push({ food, grams: row.grams });
    }
    return inNameOrder(recipes);
  }
}
