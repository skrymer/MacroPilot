import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import type { GoalProgress } from '@/domain/progress';

import { kg, percent, spokenKg, spokenPercent } from './figures';
import { GoalRing } from './GoalRing';
import { PACE_WORDS } from './paceWords';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/**
 * The day card's last row while a Goal runs, under the weight: a small arc of its percent, its kg to
 * go, its percent and pace, opening Progress (the `today-goal` prototype's verdict C).
 */
export function GoalRow({
  progress,
  reachedKg,
  onPress,
}: {
  progress: GoalProgress;
  /** The target of a Goal Reached, which the row then says, its arc closed. */
  reachedKg?: number;
  onPress: () => void;
}) {
  const tint = useTint();
  const pace = progress.pace ? PACE_WORDS[progress.pace] : undefined;
  const words =
    reachedKg === undefined
      ? {
          spoken: `Goal, ${spokenKg(progress.kgToGo)} to go, ${spokenPercent(progress.percent)}${pace ? `, ${pace.toLowerCase()}` : ''}`,
          first: `Goal · ${kg(progress.kgToGo)} to go`,
          second: pace ? `${percent(progress.percent)} · ${pace}` : percent(progress.percent),
        }
      : {
          spoken: `Goal reached, ${spokenKg(reachedKg)}`,
          first: `Goal reached · ${kg(reachedKg)}`,
          second: 'Choose how to continue',
        };
  return (
    <View>
      <View className="border-t border-line" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.spoken}
        onPress={onPress}
        android_ripple={useRipple('ink')}
        className="min-h-target min-w-target flex-row items-center gap-grid-2 py-grid-1 ios:active:opacity-60"
      >
        <GoalRing percent={reachedKg === undefined ? progress.percent : 100} size={44} />
        <View className="flex-1">
          <Text className="font-language text-body text-ink">{words.first}</Text>
          <Text className="font-language text-label text-ink-mid">{words.second}</Text>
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
