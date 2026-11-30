import { View } from 'react-native';

import { Text } from './Text';

/** A quiet outlined pill, `edge` and `ink-mid`: what something is, told and never judged in a hue. */
export function Pill({ words }: { words: string }) {
  return (
    <View className="rounded-full border border-edge px-2">
      <Text className="font-language text-label text-ink-mid">{words}</Text>
    </View>
  );
}
