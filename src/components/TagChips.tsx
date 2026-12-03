import { View } from 'react-native';

import type { Tag } from '@/domain/tag';

import { TagChip } from './TagsField';

/**
 * Log's chips: *All*, then each Tag a food carries, heard as a group called *Filter by tag*, one
 * chosen at a time, in Add food's look (DESIGN.md, *Lists and rows*).
 */
export function TagChips({
  tags,
  chosen,
  onChoose,
}: {
  tags: readonly Tag[];
  /** The chosen Tag's id, or none for *All*. */
  chosen: number | undefined;
  onChoose: (id: number | undefined) => void;
}) {
  // A Tag no food carries narrows to nothing, so with none there are no chips (PRD story 29).
  if (tags.length === 0) return null;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Filter by tag"
      className="flex-row gap-grid-1"
    >
      <TagChip
        role="radio"
        name="All"
        on={chosen === undefined}
        onPress={() => onChoose(undefined)}
      />
      {tags.map((tag) => (
        <TagChip
          key={tag.id}
          role="radio"
          name={tag.name}
          on={tag.id === chosen}
          // The chosen chip pressed again goes back to All.
          onPress={() => onChoose(tag.id === chosen ? undefined : tag.id)}
        />
      ))}
    </View>
  );
}
