import { View } from 'react-native';

import { Text } from './Text';

/** A filtered list's place when nothing matches: its words alone, in a card, the field's X the way back. */
export function NothingFound({ words }: { words: string }) {
  return (
    <View className="rounded-card bg-surface p-grid-2">
      <Text className="font-language text-body text-ink-mid">{words}</Text>
    </View>
  );
}
