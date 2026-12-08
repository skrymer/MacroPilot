import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { Ingredient } from '@/domain/recipe';

import { Hairline } from './Hairline';

/**
 * A Recipe's Ingredients in one card on `surface-lift`, a hairline between each, in the order they went
 * in: step 1's and a weighed Recipe's page's (DESIGN.md, *New recipe*).
 */
export function IngredientCard({
  lines,
  row,
}: {
  lines: readonly Ingredient[];
  row: (line: Ingredient) => ReactNode;
}) {
  return (
    // jscpd:ignore-start: the recipe prototype drew this card, and goes at its teardown (app/prototype/NOTES.md).
    <View className="overflow-hidden rounded-card bg-surface-lift">
      {lines.map((line, i) => (
        <View key={line.food.id}>
          {i > 0 ? <Hairline /> : null}
          {row(line)}
        </View>
      ))}
    </View>
    // jscpd:ignore-end
  );
}
