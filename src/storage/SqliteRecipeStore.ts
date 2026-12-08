import { inNameOrder, isFoodName, type Food } from '@/domain/food';
import { ingredient, isKept, weighedMacros, type Ingredient, type Recipe } from '@/domain/recipe';
import { inTagOrder } from '@/domain/tag';

import type { RecipeStore } from './RecipeStore';
import { withSchema } from './schema';
import { inTransaction, type SqlDatabase, type SqlStatements } from './SqlDatabase';
import { foodOfRow, insertFood, rewriteFood, type Row as FoodRow } from './SqliteFoodStore';

/**
 * A Recipe's row joined to an Ingredient and its Food; a Recipe with no Ingredient left has one row
 * whose Ingredient's columns are null (#393).
 */
type Row = { [Column in keyof FoodRow]: FoodRow[Column] | null } & {
  recipe_id: number;
  recipe: string;
  grams: number | null;
  cooked_grams: number | null;
  food_id: number | null;
  last_cooked_grams: number | null;
};

/** The row's Ingredient, or none on the row of a Recipe with no Ingredient left. */
const ingredientOfRow = (row: Row): Ingredient | undefined =>
  row.id === null || row.grams === null
    ? undefined
    : { food: foodOfRow(row as FoodRow), grams: row.grams };

/**
 * Each Ingredient's row of the Recipes `where` picks, with its Food, Retired ones too; a Recipe with no
 * Ingredient left is one row with no Food (#393).
 */
const INGREDIENTS = `SELECT r.id AS recipe_id, r.name AS recipe, r.cooked_grams, r.food_id,
       r.last_cooked_grams, i.grams,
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
      const rows = await tx.getAllAsync<Row>(`${INGREDIENTS} WHERE r.id = ? ORDER BY i.id`, [
        recipeId,
      ]);
      // Every Recipe kept has a row, an emptied one too, so one with no rows is not there.
      const [first] = rows;
      if (!first) throw new Error('The recipe is not there');
      // One with no Ingredient left gives none, and weighedMacros refuses it.
      const ingredients = rows.flatMap((row) => ingredientOfRow(row) ?? []);
      const macros = weighedMacros(ingredients, cookedGrams);
      // Weighed once, a Recipe is its Food: weighed again, that Food is rewritten, never a second kept (#394).
      const food = { name: first.recipe, macros };
      const foodId = first.food_id ?? (await insertFood(tx, food, tagNames));
      if (first.food_id !== null) await rewriteFood(tx, foodId, food, tagNames);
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
    const links = await db.getAllAsync<{ recipe_id: number; id: number; name: string }>(
      `SELECT r.id AS recipe_id, tags.id, tags.name FROM recipes r
         JOIN food_tags ON food_tags.food_id = r.food_id
         JOIN tags ON tags.id = food_tags.tag_id`,
      [],
    );
    const tagsOf = (recipe: number) =>
      inTagOrder(
        links.filter((link) => link.recipe_id === recipe).map(({ id, name }) => ({ id, name })),
      );
    return inNameOrder(
      [...byRecipe.values()].map((recipe) =>
        recipe.foodId === undefined ? recipe : { ...recipe, tags: tagsOf(recipe.id) },
      ),
    );
  }
}
