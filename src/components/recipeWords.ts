import type { RawTotal } from '@/domain/recipe';

import { grams, kcal } from './figures';

/** A Recipe's Raw total under its Ingredients, as New recipe and the design page say it. */
export const rawTotalWords = (total: RawTotal) =>
  `Raw total ${grams(total.grams)} · ${kcal(total.calories)}`;

/** How many Ingredients a Recipe has, in words. */
export const ingredientCount = (count: number) =>
  `${count} ${count === 1 ? 'ingredient' : 'ingredients'}`;

/** A Recipe Not weighed yet on Foods: its line under the name, and the same as a screen reader says it. */
export function recipeWords(name: string, ingredients: number) {
  const count = ingredientCount(ingredients);
  return {
    detail: `Recipe · ${count} · Not weighed yet`,
    spoken: `${name}, Recipe, ${count}, Not weighed yet`,
  };
}
