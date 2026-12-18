import type { CommonFood } from '@/domain/commonFood';
import { inNameOrder, isFoodName, type Food } from '@/domain/food';
import { ingredient, isKept, type Recipe } from '@/domain/recipe';

import type { RecipeStore } from './RecipeStore';
import { withSchema } from './schema';
import { inTransaction, type SqlDatabase, type SqlStatements } from './SqlDatabase';
import { foodOfRow, type Row as FoodRow } from './SqliteFoodRow';
import { foodMadeFrom, insertFood, readTags, retireFood, rewriteFood } from './SqliteFoodStore';
import { FOOD_KEPT, INGREDIENTS, ingredientOfRow, weighedFood, type Row } from './SqliteRecipeRows';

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

/** The Food's id, or the id of the Food a Common food is made, or was made already. */
async function foodIdOf(tx: SqlStatements, of: number | CommonFood): Promise<number> {
  return typeof of === 'number' ? of : (await foodMadeFrom(tx, of)).id;
}

/** The Food of an Ingredient already in a Recipe, Retired or not. */
async function heldFood(tx: SqlStatements, foodId: number): Promise<Food> {
  const [held] = await tx.getAllAsync<FoodRow>('SELECT * FROM foods WHERE id = ?', [foodId]);
  return foodOfRow(held!);
}

/**
 * A weighed Recipe whose grams change is Not weighed yet until weighed again: its Food's figures are
 * the old grams' (#394). It keeps its Food and its last Cooked weight.
 */
async function unweigh(tx: SqlStatements, recipeId: number) {
  await tx.runAsync(
    `UPDATE recipes SET last_cooked_grams = cooked_grams, cooked_grams = NULL
      WHERE id = ? AND cooked_grams IS NOT NULL`,
    [recipeId],
  );
}

export class SqliteRecipeStore implements RecipeStore {
  constructor(private readonly db: SqlDatabase) {}

  async keep(name: string, of: number | CommonFood, grams: number): Promise<number> {
    // The Recipe and its first Ingredient are kept together or not at all.
    return inTransaction(await withSchema(this.db), async (tx) => {
      const foodId = await foodIdOf(tx, of);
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

  async addIngredient(recipeId: number, of: number | CommonFood, grams: number): Promise<void> {
    const db = await withSchema(this.db);
    await db.withTransactionAsync(async (tx) => {
      const foodId = await foodIdOf(tx, of);
      const [had] = await tx.getAllAsync<{ grams: number }>(
        'SELECT grams FROM recipe_ingredients WHERE recipe_id = ? AND food_id = ?',
        [recipeId, foodId],
      );
      // Judged as the first Ingredient is, by the domain. A Food already in the Recipe takes its new
      // grams though it is Retired since: that is no adding of it (ADR 0018, #394).
      const added = ingredient(
        had ? await heldFood(tx, foodId) : await offeredFood(tx, foodId),
        grams,
      );
      // A Food already in the Recipe keeps its place and takes the grams last given.
      await tx.runAsync(
        'UPDATE recipe_ingredients SET grams = ? WHERE recipe_id = ? AND food_id = ?',
        [added.grams, recipeId, added.food.id],
      );
      await tx.runAsync(
        'INSERT OR IGNORE INTO recipe_ingredients (recipe_id, food_id, grams) VALUES (?, ?, ?)',
        [recipeId, added.food.id, added.grams],
      );
      // The grams it had again change nothing the Recipe's Food was worked out from.
      if (had?.grams !== added.grams) await unweigh(tx, recipeId);
    });
  }

  async removeIngredient(recipeId: number, foodId: number): Promise<void> {
    const db = await withSchema(this.db);
    // The Ingredient goes and the Recipe is Not weighed yet together, or neither.
    await db.withTransactionAsync(async (tx) => {
      await tx.runAsync('DELETE FROM recipe_ingredients WHERE recipe_id = ? AND food_id = ?', [
        recipeId,
        foodId,
      ]);
      await unweigh(tx, recipeId);
    });
  }

  async delete(recipeId: number): Promise<void> {
    const db = await withSchema(this.db);
    // Its Food retired and the Recipe gone together, or neither.
    await db.withTransactionAsync(async (tx) => {
      const deleting = await tx.getAllAsync<{ food_id: number | null }>(
        'SELECT food_id FROM recipes WHERE id = ?',
        [recipeId],
      );
      for (const { food_id } of deleting) await retireFood(tx, food_id);
      await tx.runAsync('DELETE FROM recipes WHERE id = ?', [recipeId]);
    });
  }

  async rename(recipeId: number, name: string): Promise<void> {
    if (!isFoodName(name)) throw new Error('A recipe needs a name');
    const db = await withSchema(this.db);
    // Weighed, a Recipe is its Food, and the two are renamed together or neither is (#394).
    await db.withTransactionAsync(async (tx) => {
      await tx.runAsync('UPDATE recipes SET name = ? WHERE id = ?', [name, recipeId]);
      await tx.runAsync(
        'UPDATE foods SET name = ? WHERE id = (SELECT food_id FROM recipes WHERE id = ?)',
        [name, recipeId],
      );
    });
  }

  async weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void> {
    const db = await withSchema(this.db);
    // The Food, its Tags, and the Recipe's weight and link are kept together or not at all.
    await db.withTransactionAsync(async (tx) => {
      const made = await weighedFood(tx, recipeId, cookedGrams);
      const { food } = made;
      // Weighed once, a Recipe is its Food: weighed again, that Food is rewritten, never a second kept (#394).
      let { foodId } = made;
      if (foodId === null) foodId = await insertFood(tx, food, tagNames);
      else await rewriteFood(tx, foodId, food, tagNames);
      await tx.runAsync('UPDATE recipes SET cooked_grams = ?, food_id = ? WHERE id = ?', [
        cookedGrams,
        foodId,
        recipeId,
      ]);
    });
  }

  async list(): Promise<Recipe[]> {
    const db = await withSchema(this.db);
    // A Recipe whose Food was deleted from Foods is gone with it, as Foods shows (#395).
    const rows = await db.getAllAsync<Row>(
      `${INGREDIENTS}
        WHERE r.food_id IS NULL OR ${FOOD_KEPT}
        ORDER BY r.id, i.id`,
      [],
    );
    const byRecipe = new Map<number, Recipe>();
    for (const row of rows) {
      const kept = { id: row.recipe_id, name: row.recipe, ingredients: [] };
      // Weighed, a Recipe has its Cooked weight and its Food, written together by `weigh`; its grams
      // changed since, its Food and its last Cooked weight, written together by `unweigh`.
      const recipe: Recipe =
        byRecipe.get(row.recipe_id) ??
        (row.food_id === null
          ? kept
          : row.cooked_grams === null
            ? { ...kept, foodId: row.food_id, lastCookedGrams: row.last_cooked_grams! }
            : { ...kept, cookedGrams: row.cooked_grams, foodId: row.food_id });
      const line = ingredientOfRow(row);
      if (line) recipe.ingredients.push(line);
      byRecipe.set(row.recipe_id, recipe);
    }
    // The Tags of the Food each Recipe weighed before is, offered or not (#394).
    const tagsOf = await readTags(db);
    return inNameOrder(
      [...byRecipe.values()].map((recipe) =>
        recipe.foodId === undefined ? recipe : { ...recipe, tags: tagsOf(recipe.foodId) },
      ),
    );
  }
}
