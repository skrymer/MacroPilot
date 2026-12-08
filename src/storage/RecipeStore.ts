import type { Recipe } from '@/domain/recipe';

/**
 * The Recipes the user keeps, Not weighed yet (ADR 0010, amended 7 December 2026: a Recipe is saved as
 * it is built). A call that fails rejects, and has changed nothing.
 */
export interface RecipeStore {
  /**
   * Keeps a new Recipe with its first Ingredient, together or not at all, and gives its id. A Retired
   * Food, one that is not there, and grams that are not more than 0 reject.
   */
  keep(name: string, foodId: number, grams: number): Promise<number>;
  /**
   * Puts a Food in a kept Recipe at `grams`; a Food already in it stays one line, where it was, at the
   * grams last given. A Recipe that is not there rejects, as does a Retired Food.
   */
  addIngredient(recipeId: number, foodId: number, grams: number): Promise<void>;
  /** Renames a kept Recipe, as it is typed; a blank name rejects and the one it had stays. */
  rename(recipeId: number, name: string): Promise<void>;
  /** In order of name; each Recipe's Ingredients in the order they went in. */
  list(): Promise<Recipe[]>;
}
