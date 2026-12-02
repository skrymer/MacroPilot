import { Pressable } from 'react-native';

import { caloriesPer100g, type Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { grams, kcal } from './figures';
import { Text } from './Text';

/** A frequent food as a tile, heard as *Log* it. */
export function FrequentTile({ food, onLog }: { food: Food; onLog: () => void }) {
  const name = shownName(food.name);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Log ${name}`}
      onPress={onLog}
      className="min-h-target min-w-target w-36 rounded-2xl bg-surface p-grid-2"
    >
      <Text numberOfLines={2} className="font-language-bold text-body text-ink">
        {name}
      </Text>
      <Text className="font-weighed text-label text-ink">{kcal(caloriesPer100g(food.macros))}</Text>
      <Text className="font-language text-label text-ink-mid">
        {`${grams(food.macros.protein)} protein per ${grams(100)}`}
      </Text>
    </Pressable>
  );
}
