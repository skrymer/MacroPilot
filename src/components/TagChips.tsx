import { ScrollView, View } from 'react-native';

import type { Tag } from '@/domain/tag';

import { TagChip } from './TagsField';

/**
 * Log's chips: *All*, then each Tag a food carries, heard as a group called *Filter by tag*, one
 * chosen at a time, in Add food's look, on one line scrolled sideways to the screen's edge
 * (DESIGN.md, *Lists and rows*).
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
    // One line, scrolled sideways: in a row that did not scroll, the sixth chip was squeezed to 38 px
    // and the seventh to none (measured on the emulator, #285). With the filter's keyboard up, a
    // press on a chip acts at once (rn-dev, Gotchas).
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      className="-mx-page"
      contentContainerClassName="px-page"
    >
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
    </ScrollView>
  );
}
