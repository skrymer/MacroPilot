import { useState } from 'react';
import { View } from 'react-native';

import type { RecipeMove } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';

import { grams, kcal } from './figures';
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
      {(all ? moves : moves.slice(0, 3)).map((move) => (
        <Row
          key={move.id}
          name={shownName(move.name)}
          detail={move.before === undefined ? '' : `was ${kcal(move.before)} per ${grams(100)}`}
          figure={move.after === undefined ? '' : kcal(move.after)}
          spoken={shownName(move.name)}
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
