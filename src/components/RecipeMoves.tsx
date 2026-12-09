import { useState } from 'react';
import { View } from 'react-native';

import type { RecipeMove } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';

import { grams, kcal, spokenKcalFromTo } from './figures';
import { recipeCount } from './recipeWords';
import { Row } from './Row';
import { ShowAll } from './ShowAll';
import { Text } from './Text';

/**
 * The Recipes a Food's correction works out again, on Edit food before the save (the edit-food
 * prototype's verdict, 7 December 2026; #395): the count, the three that move most, and the rest on
 * Show all, as the Weekly reviews card has it.
 */
export function RecipeMoves({ moves }: { moves: readonly RecipeMove[] }) {
  const [all, setAll] = useState(false);
  if (moves.length === 0) return null;
  return (
    <View className="overflow-hidden rounded-card bg-surface-lift">
      <Text className="px-grid-2 pt-grid-2 font-language-bold text-body text-ink">
        {`Also updates ${recipeCount(moves.length)}`}
      </Text>
      {(all ? moves : moves.slice(0, 3)).map(({ id, name, before, after }) => (
        <Row
          key={id}
          name={shownName(name)}
          // A Recipe Not weighed yet has neither figure, so its name alone is shown and heard (#395).
          {...(before === undefined || after === undefined
            ? { detail: '', figure: '', spoken: shownName(name) }
            : {
                detail: `was ${kcal(before)} per ${grams(100)}`,
                figure: kcal(after),
                spoken: `${shownName(name)}, ${spokenKcalFromTo(before, after)} per 100 grams`,
              })}
        />
      ))}
      {moves.length > 3 ? (
        <ShowAll
          label={all ? 'Show less' : `Show all ${moves.length}`}
          opens={all ? 'up' : 'down'}
          onPress={() => setAll(!all)}
        />
      ) : null}
    </View>
  );
}
