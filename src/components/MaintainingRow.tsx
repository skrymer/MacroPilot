import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import type { Drift } from '@/domain/progress';

import { HEADING_ICON } from './CardHeading';
import { DRIFT_WORDS } from './driftWords';
import { kg, spokenKg } from './figures';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * The day card's last row in Maintenance Mode, under the weight: the Goal's sign, the Trend Weight
 * held, and its Drift's line, told and never acted on, opening Progress (the `today-goal`
 * prototype's verdict C).
 */
export function MaintainingRow({
  trendKg,
  drift,
  onPress,
}: {
  trendKg: number;
  drift: Drift;
  onPress: () => void;
}) {
  const tint = useTint();
  const { name, line } = DRIFT_WORDS[drift];
  return (
    <View>
      <View className="border-t border-line" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Maintaining, ${spokenKg(trendKg)}, ${name.toLowerCase()}. ${line}`}
        onPress={onPress}
        android_ripple={useRipple('ink')}
        className="min-h-target min-w-target flex-row items-center gap-grid-2 py-grid-1 ios:active:opacity-60"
      >
        <SymbolView name={HEADING_ICON.goal} size={24} tintColor={tint['accent-edge']} />
        <View className="flex-1">
          <Text className="font-language text-body text-ink">{`Maintaining · ${kg(trendKg)}`}</Text>
          <Text className="font-language text-label text-ink-mid">{line}</Text>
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
