import { Pressable } from 'react-native';

import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { Text } from './Text';

/** A frequent food as a tile, heard as *Log* it. */
export function FrequentTile({ food }: { food: Food }) {
  const name = shownName(food.name);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Log ${name}`}
      className="min-h-target min-w-target w-36 rounded-2xl bg-surface p-grid-2"
    >
      <Text numberOfLines={2} className="font-language-bold text-body text-ink">
        {name}
      </Text>
    </Pressable>
  );
}
