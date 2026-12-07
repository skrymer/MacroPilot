import { View } from 'react-native';

import type { Recipe } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';

import { Button } from './Button';
import { recipeWords } from './recipeWords';
import { Text } from './Text';

/** A Recipe Not weighed yet on Foods, in its card, with the way to weigh it. */
export function RecipeRow({ recipe, onWeigh }: { recipe: Recipe; onWeigh: () => void }) {
  const name = shownName(recipe.name);
  const words = recipeWords(name, recipe.ingredients.length);
  return (
    <View className="mt-grid-2 gap-grid-1 rounded-card bg-surface p-grid-2">
      <View accessible accessibilityLabel={words.spoken}>
        <Text className="font-language text-body text-ink">{name}</Text>
        <Text className="font-language text-label text-ink-mid">{words.detail}</Text>
      </View>
      <Button label="Weigh it" secondary onPress={onWeigh} />
    </View>
  );
}
