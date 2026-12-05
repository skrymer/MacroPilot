import { caloriesPer100g, type Macros } from '@/domain/food';

import { grams, kcal, spokenGrams, spokenKcal } from './figures';

/**
 * A food's figures per 100 g, as a row or a tile shows and says them. Wherever `figure` and `detail`
 * are drawn, `spoken` is what a screen reader is given for them.
 */
export function per100gWords(macros: Macros) {
  const calories = caloriesPer100g(macros);
  return {
    figure: kcal(calories),
    detail: `${grams(macros.protein)} protein per ${grams(100)}`,
    spoken: `${spokenKcal(calories)}, ${spokenGrams(macros.protein)} of protein per 100 grams`,
  };
}
