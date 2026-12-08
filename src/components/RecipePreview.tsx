import { caloriesPer100g } from '@/domain/food';
import { weighedMacros, type Ingredient } from '@/domain/recipe';

import { grams, kcal } from './figures';
import { QuietNote } from './QuietNote';
import { Text } from './Text';

/** What 100 g of a Recipe's dish holds, once it has a Cooked weight (#392). */
export function RecipePreview({
  ingredients,
  cookedGrams,
}: {
  ingredients: readonly Ingredient[];
  cookedGrams?: number;
}) {
  // Nothing until there is a weight to share it over: never 0 kcal (DESIGN.md, Figures).
  if (cookedGrams === undefined) return null;
  const macros = weighedMacros(ingredients, cookedGrams);
  const fibre = macros.fibre === undefined ? 'fibre not stated' : `${grams(macros.fibre)} fibre`;
  return (
    <QuietNote
      sign={{ ios: 'fork.knife', android: 'restaurant' }}
      title={<Text className="font-language-bold text-body text-ink">{`Per ${grams(100)}`}</Text>}
    >
      <Text className="font-language text-body text-ink">
        {`${kcal(caloriesPer100g(macros))} · ${grams(macros.protein)} protein`}
      </Text>
      <Text className="font-language text-label text-ink-mid">
        {`${grams(macros.carbohydrate)} carbohydrate · ${grams(macros.fat)} fat · ${fibre}`}
      </Text>
    </QuietNote>
  );
}
