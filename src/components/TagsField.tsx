import { Pressable, View } from 'react-native';

import { FieldFrame } from './FieldFrame';
import { Text } from './Text';

/** A form's *Tags, optional*: every Tag as a chip, wrapped. */
export function TagsField({ offered }: { offered: readonly string[] }) {
  return (
    <FieldFrame label="Tags, optional">
      <View className="flex-row flex-wrap gap-grid-1">
        {offered.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: false }}
            accessibilityLabel={name}
            className="min-h-target min-w-target flex-row items-center rounded-full border border-edge px-3"
          >
            <Text className="font-language text-label text-ink">{name}</Text>
          </Pressable>
        ))}
      </View>
    </FieldFrame>
  );
}
