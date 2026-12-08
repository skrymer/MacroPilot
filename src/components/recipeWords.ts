import type { RawTotal } from '@/domain/recipe';

import { grams, kcal, spokenGrams } from './figures';

/** A Recipe's Raw total under its Ingredients, as New recipe and the design page say it. */
export const rawTotalWords = (total: RawTotal) =>
  `Raw total ${grams(total.grams)} · ${kcal(total.calories)}`;

/** What a swipe and *Remove from recipe* both say when an Ingredient could not be taken off (#393). */
export const REMOVE_FAILED = 'Could not remove the ingredient. It is still in the recipe.';

/** How many Recipes, in words: Edit food's count of those a correction moves (#395). */
export const recipeCount = (count: number) => `${count} ${count === 1 ? 'recipe' : 'recipes'}`;

/** How many Ingredients a Recipe has, in words. */
export const ingredientCount = (count: number) =>
  `${count} ${count === 1 ? 'ingredient' : 'ingredients'}`;

/** Weigh it's offer of the last Cooked weight, as step 2 and the design page say it (#394). */
export const sameAsLastTimeWords = (cookedGrams: number) =>
  `Same as last time: ${grams(cookedGrams)}`;

/** A weighed Recipe's raw grams and what it makes, as its page says them (#394). */
export const madeWords = (rawGrams: number, cookedGrams: number) =>
  `${grams(rawGrams)} raw · makes ${grams(cookedGrams)}`;

/** A weighed Recipe's counts, as Finish recipe says them: its Ingredients, raw grams and what it makes. */
export const recipeCounts = (ingredients: number, rawGrams: number, cookedGrams: number) =>
  `${ingredientCount(ingredients)} · ${madeWords(rawGrams, cookedGrams)}`;

/**
 * A Recipe on Foods: its line under the name, and the same as a screen reader says it. Not weighed yet
 * until it has a Cooked weight, and then what it makes.
 */
export function recipeWords(name: string, ingredients: number, cookedGrams?: number) {
  const count = ingredientCount(ingredients);
  const [shown, said] =
    cookedGrams === undefined
      ? ['Not weighed yet', 'Not weighed yet']
      : [`makes ${grams(cookedGrams)}`, `makes ${spokenGrams(cookedGrams)}`];
  return { detail: `Recipe · ${count} · ${shown}`, spoken: `${name}, Recipe, ${count}, ${said}` };
}
