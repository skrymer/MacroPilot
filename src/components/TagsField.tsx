import { View } from 'react-native';

import { FieldFrame } from './FieldFrame';
import { NewTagField } from './NewTagField';
import { TagChip } from './TagChip';

/**
 * A form's *Tags, optional*: every Tag as a chip, wrapped, each turned on and off by a press; under
 * them a *New tag* field whose *Add* puts the tag on at once (DESIGN.md, *Forms*).
 */
export function TagsField({
  offered,
  chosen,
  typed,
  onType,
  onToggle,
  onAdd,
}: {
  offered: readonly string[];
  chosen: readonly string[];
  typed: string;
  onType: (typed: string) => void;
  onToggle: (name: string) => void;
  onAdd: (name: string) => void;
}) {
  return (
    <FieldFrame label="Tags, optional">
      <View className="gap-grid-1">
        <View className="flex-row flex-wrap gap-grid-1">
          {offered.map((name) => (
            <TagChip
              key={name}
              name={name}
              on={chosen.includes(name)}
              onPress={() => onToggle(name)}
            />
          ))}
        </View>
        <NewTagField typed={typed} onType={onType} onAdd={onAdd} />
      </View>
    </FieldFrame>
  );
}
