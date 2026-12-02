import { View } from 'react-native';

import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { Text } from './Text';

/** A food's Tags as quiet pills under its row on Foods, heard as *Tags on Skyr* (DESIGN.md, *Lists and rows*). */
export function TagPills({ food }: { food: Food }) {
  if (!food.tags?.length) return null;
  return (
    <View
      accessible
      accessibilityLabel={`Tags on ${shownName(food.name)}`}
      className="flex-row flex-wrap gap-grid-1 px-grid-2 pb-3"
    >
      {(food.tags ?? []).map(({ id, name }) => (
        <Text
          key={id}
          className="rounded-full bg-surface-lift px-2 font-language text-label text-ink-mid"
        >
          {name}
        </Text>
      ))}
    </View>
  );
}
