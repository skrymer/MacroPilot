import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * A row closing the day card under the weight, after a line: a sign, two lines of words and a
 * chevron, heard as `spoken`, opening what it says more of (the goal row and the maintaining row).
 */
export function DayCardRow({
  sign,
  first,
  second,
  spoken,
  onPress,
}: {
  sign: ReactNode;
  first: string;
  second: string;
  spoken: string;
  onPress: () => void;
}) {
  const tint = useTint();
  return (
    <View>
      <View className="border-t border-line" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={onPress}
        android_ripple={useRipple('ink')}
        className="min-h-target min-w-target flex-row items-center gap-grid-2 py-grid-1 ios:active:opacity-60"
      >
        {sign}
        <View className="flex-1">
          <Text className="font-language text-body text-ink">{first}</Text>
          <Text className="font-language text-label text-ink-mid">{second}</Text>
        </View>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={16}
          tintColor={tint['ink-mid']}
        />
      </Pressable>
    </View>
  );
}
