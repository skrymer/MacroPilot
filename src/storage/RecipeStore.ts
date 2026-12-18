import type { CommonFood } from '@/domain/commonFood';
import type { Recipe } from '@/domain/recipe';

/**
 * The Recipes the user keeps, Not weighed yet (ADR 0010, amended 7 December 2026: a Recipe is saved as
 * it is built). A call that fails rejects, and has changed nothing.
 */
export interface RecipeStore {
  /**
   * Keeps a new Recipe with its first Ingredient, together or not at all, and gives its id. The
   * Ingredient is of a Food, by its id, or of a Common food, made a Food with it unless one made from it
   * is kept (CONTEXT.md, *Common food*). A Retired Food, one that is not there, and grams that are not
   * more than 0 reject.
   */
  keep(name: string, of: number | CommonFood, grams: number): Promise<number>;
  /**
   * Puts a Food in a kept Recipe at `grams`, or a Common food as `keep` does; a Food already in it stays
   * one line, where it was, at the grams last given. A Recipe that is not there rejects, as does a
   * Retired Food not already in it (ADR 0018: a Retired Ingredient's grams change, which is no adding
   * of it). A weighed Recipe whose grams this changes is Not weighed yet, keeping its Food and its last
   * Cooked weight (#394).
   */
  addIngredient(recipeId: number, of: number | CommonFood, grams: number): Promise<void>;
  /**
   * Takes the Food's Ingredient out of a Recipe; the others keep their places (#393). A weighed Recipe
   * is Not weighed yet after it, keeping its Food and its last Cooked weight (#394).
   */
  removeIngredient(recipeId: number, foodId: number): Promise<void>;
  /**
   * Deletes a Recipe with its Ingredients, and retires the Food it was weighed as before, if any, all
   * together or not at all.
   */
  delete(recipeId: number): Promise<void>;
  /**
   * Renames a kept Recipe when step 1 is left, and its Food with it once weighed; a blank name rejects
   * and the one it had stays.
   */
  rename(recipeId: number, name: string): Promise<void>;
  /**
   * Weighs a kept Recipe at `cookedGrams`: keeps a Food of its name and its Macros per 100 g
   * (`weighedMacros`) with `tagNames`, and links it, all together or not at all (#392). Weighed before,
   * its one Food is rewritten, its Tags those given, never a second kept (#394). One not there rejects.
   */
  weigh(recipeId: number, cookedGrams: number, tagNames: readonly string[]): Promise<void>;
  /** In order of name; each Recipe's Ingredients in the order they went in. */
  list(): Promise<Recipe[]>;
}
