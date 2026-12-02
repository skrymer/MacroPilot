import { View } from 'react-native';

import type { Food } from '@/domain/food';
import { shownName } from '@/domain/shownName';

import { tagPills } from './tagPills';
import { Text } from './Text';

/**
 * A food's Tags as quiet pills under its row on Foods, heard as *Tags on Skyr*: five whole, or four
 * and *+2*, heard as *2 more tags on Skyr* (DESIGN.md, *Lists and rows*).
 */
export function TagPills({ food }: { food: Food }) {
  if (!food.tags?.length) return null;
  const name = shownName(food.name);
  const { shown, more } = tagPills(food.tags.map((tag) => tag.name));
  return (
    <View
      accessible
      accessibilityLabel={`Tags on ${name}`}
      className="flex-row flex-wrap gap-grid-1 px-grid-2 pb-3"
    >
      {shown.map((tag) => (
        <Text
          key={tag}
          className="rounded-full bg-surface-lift px-2 font-language text-label text-ink-mid"
        >
          {tag}
        </Text>
      ))}
      {more > 0 ? (
        <Text
          accessibilityLabel={`${more} more tags on ${name}`}
          className="rounded-full border border-edge px-2 font-language text-label text-ink-mid"
        >
          {`+${more}`}
        </Text>
      ) : null}
    </View>
  );
}
