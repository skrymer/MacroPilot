import { Pressable, View } from 'react-native';

import { FieldFrame } from './FieldFrame';
import { Text } from './Text';

/** A form's *Tags, optional*: every Tag as a chip, wrapped, each turned on and off by a press. */
export function TagsField({
  offered,
  chosen,
  onToggle,
}: {
  offered: readonly string[];
  chosen: readonly string[];
  onToggle: (name: string) => void;
}) {
  return (
    <FieldFrame label="Tags, optional">
      <View className="flex-row flex-wrap gap-grid-1">
        {offered.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: chosen.includes(name) }}
            accessibilityLabel={name}
            onPress={() => onToggle(name)}
            className="min-h-target min-w-target flex-row items-center rounded-full border border-edge px-3"
          >
            <Text className="font-language text-label text-ink">{name}</Text>
          </Pressable>
        ))}
      </View>
    </FieldFrame>
  );
}
