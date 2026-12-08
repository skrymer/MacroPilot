import { inNameOrder, isFoodName, type Food } from '@/domain/food';
import { ingredient, isKept, weighedMacros, type Recipe } from '@/domain/recipe';
import { tagName } from '@/domain/tag';

import type { RecipeStore } from './RecipeStore';
import { withSchema } from './schema';
import type { SqlDatabase, SqlStatements } from './SqlDatabase';
import { foodOfRow, linkTags, type Row as FoodRow } from './SqliteFoodStore';

/** An Ingredient's row joined to its Recipe and its Food. */
type Row = FoodRow & {
  recipe_id: number;
  recipe: string;
  grams: number;
  cooked_grams: number | null;
  food_id: number | null;
};

/** Each Ingredient's row of the Recipes `where` picks, with its Food, Retired ones too. */
const INGREDIENTS = `SELECT r.id AS recipe_id, r.name AS recipe, r.cooked_grams, r.food_id, i.grams,
       f.id, f.name, f.protein, f.carbohydrate, f.fat, f.fibre, f.alcohol, f.barcode
  FROM recipes r
  JOIN recipe_ingredients i ON i.recipe_id = r.id
  JOIN foods f ON f.id = i.food_id`;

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

  async weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void> {
    const db = await withSchema(this.db);
    // The Food, its Tags, and the Recipe's weight and link are kept together or not at all.
    await db.withTransactionAsync(async (tx) => {
      const rows = await tx.getAllAsync<Row>(`${INGREDIENTS} WHERE r.id = ? ORDER BY i.id`, [
        recipeId,
      ]);
      const ingredients = rows.map((row) => ({ food: foodOfRow(row), grams: row.grams }));
      const macros = weighedMacros(ingredients, cookedGrams);
      await tx.runAsync(
        'INSERT INTO foods (name, protein, carbohydrate, fat, fibre, alcohol) VALUES (?, ?, ?, ?, ?, ?)',
        [
          rows[0]!.recipe,
          macros.protein,
          macros.carbohydrate,
          macros.fat,
          macros.fibre ?? null,
          macros.alcohol ?? null,
        ],
      );
      const [food] = await tx.getAllAsync<{ id: number }>('SELECT last_insert_rowid() AS id', []);
      await linkTags(tx, food!.id, tagNames.map(tagName));
      await tx.runAsync('UPDATE recipes SET cooked_grams = ?, food_id = ? WHERE id = ?', [
        cookedGrams,
        food!.id,
        recipeId,
      ]);
    });
  }

  async list(): Promise<Recipe[]> {
    const db = await withSchema(this.db);
    const rows = await db.getAllAsync<Row>(`${INGREDIENTS} ORDER BY r.id, i.id`, []);
    const byRecipe = new Map<number, Recipe>();
    for (const row of rows) {
      const recipe = byRecipe.get(row.recipe_id) ?? {
        id: row.recipe_id,
        name: row.recipe,
        ingredients: [],
        cookedGrams: row.cooked_grams ?? undefined,
        foodId: row.food_id ?? undefined,
      };
      recipe.ingredients.push({ food: foodOfRow(row), grams: row.grams });
      byRecipe.set(row.recipe_id, recipe);
    }
    return inNameOrder([...byRecipe.values()]);
  }
}
