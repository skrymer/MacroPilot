import { View } from 'react-native';

import { Text } from './Text';

/** A row's name, with its detail under it in the quieter ink, taking the row's room. */
export function NameAndDetail({ name, detail }: { name: string; detail: string }) {
  return (
    <View className="min-w-name flex-1">
      <Text className="font-language text-body text-ink">{name}</Text>
      <Text className="font-language text-label text-ink-mid">{detail}</Text>
    </View>
  );
}
