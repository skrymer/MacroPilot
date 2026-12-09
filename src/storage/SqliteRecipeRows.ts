import { newFood, type NewFood } from '@/domain/food';
import { weighedMacros, type Ingredient } from '@/domain/recipe';

import type { SqlStatements } from './SqlDatabase';
import { foodOfRow, type Row as FoodRow } from './SqliteFoodRow';

/**
 * A Recipe's row joined to an Ingredient and its Food; a Recipe with no Ingredient left has one row
 * whose Ingredient's columns are null (#393).
 */
export type Row = { [Column in keyof FoodRow]: FoodRow[Column] | null } & {
  recipe_id: number;
  recipe: string;
  grams: number | null;
  cooked_grams: number | null;
  food_id: number | null;
  last_cooked_grams: number | null;
};

/** The row's Ingredient, or none on the row of a Recipe with no Ingredient left. */
export const ingredientOfRow = (row: Row): Ingredient | undefined =>
  row.id === null || row.grams === null
    ? undefined
    : { food: foodOfRow(row as FoodRow), grams: row.grams };

/**
 * Each Ingredient's row of the Recipes `where` picks, with its Food, Retired ones too; a Recipe with no
 * Ingredient left is one row with no Food (#393).
 */
export const INGREDIENTS = `SELECT r.id AS recipe_id, r.name AS recipe, r.cooked_grams, r.food_id,
       r.last_cooked_grams, i.grams,
       f.id, f.name, f.protein, f.carbohydrate, f.fat, f.fibre, f.alcohol, f.barcode
  FROM recipes r
  LEFT JOIN recipe_ingredients i ON i.recipe_id = r.id
  LEFT JOIN foods f ON f.id = i.food_id`;

/**
 * A Recipe `r` whose Food was not deleted: one whose Food was is gone with it, from every list and every
 * working out again (ADR 0018, #395). Holds for a Recipe weighed before; one never weighed has no Food.
 */
export const FOOD_KEPT = 'r.food_id NOT IN (SELECT id FROM foods WHERE retired = 1)';

/**
 * The Food a Recipe makes at `cookedGrams`, from its Ingredients as they now stand, judged by the domain,
 * and the Food it already is, if weighed before: weighing's and a correction's (#392, #395). One not there
 * rejects; one with no Ingredient left gives none, and `weighedMacros` refuses it.
 */
export async function weighedFood(
  tx: SqlStatements,
  recipeId: number,
  cookedGrams: number,
): Promise<{ food: NewFood; foodId: number | null }> {
  const rows = await tx.getAllAsync<Row>(`${INGREDIENTS} WHERE r.id = ? ORDER BY i.id`, [recipeId]);
  // Every Recipe kept has a row, an emptied one too, so one with no rows is not there.
  const [first] = rows;
  if (!first) throw new Error('The recipe is not there');
  const ingredients = rows.flatMap((row) => ingredientOfRow(row) ?? []);
  const macros = weighedMacros(ingredients, cookedGrams);
  return { food: newFood({ name: first.recipe, macros }), foodId: first.food_id };
}
