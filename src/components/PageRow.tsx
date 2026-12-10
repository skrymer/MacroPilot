import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { CHEVRONS } from './ShowAll';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A row that opens a page of its own: its name over what the page holds, and a chevron, read out as
 * one thing (DESIGN.md, *Lists and rows*).
 */
export function PageRow({
  name,
  detail,
  onPress,
}: {
  name: string;
  detail: string;
  onPress: () => void;
}) {
  const tint = useTint();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${detail}`}
      onPress={onPress}
      android_ripple={useRipple('ink')}
      className="min-h-two-line min-w-target flex-row items-center gap-x-grid-2 px-grid-2 py-3 ios:active:opacity-60"
    >
      <View className="min-w-name flex-1">
        <Text className="font-language text-body text-ink">{name}</Text>
        <Text className="font-language text-label text-ink-mid">{detail}</Text>
      </View>
      <SymbolView name={CHEVRONS.right} size={16} tintColor={tint['ink-mid']} />
    </Pressable>
  );
}
