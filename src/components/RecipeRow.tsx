import { View } from 'react-native';

import type { Recipe } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';

import { Button } from './Button';
import { deleteAction } from './deleteAction';
import { recipeWords } from './recipeWords';
import { Text } from './Text';

/** A Recipe Not weighed yet on Foods, a row of the foods' card, with the way to weigh it. */
export function RecipeRow({
  recipe,
  onWeigh,
  onDelete,
}: {
  recipe: Recipe;
  onWeigh: () => void;
  /** A screen reader's *Delete* among the row's actions, in place of the swipe. */
  onDelete: () => void;
}) {
  const name = shownName(recipe.name);
  const words = recipeWords(name, recipe.ingredients.length);
  return (
    <View className="gap-grid-1 px-grid-2 py-3">
      <View accessible accessibilityLabel={words.spoken} {...deleteAction(onDelete)}>
        <Text className="font-language text-body text-ink">{name}</Text>
        <Text className="font-language text-label text-ink-mid">{words.detail}</Text>
      </View>
      <Button label="Weigh it" secondary onPress={onWeigh} />
    </View>
  );
}
