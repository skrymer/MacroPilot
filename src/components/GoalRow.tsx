import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import type { GoalProgress, Pace } from '@/domain/progress';

import { kg, spokenKg } from './figures';
import { GoalRing } from './GoalRing';
import { Text } from './Text';
import { useRipple } from './useRipple';
import { useTint } from './useTint';

/** A Pace in the reference's words. */
const PACE_WORDS: Record<Pace, string> = {
  stalled: 'Stalled',
  behind: 'Behind',
  'on pace': 'On pace',
  ahead: 'Ahead',
};

/**
 * The day card's last row while a Goal runs, under the weight: a small arc of its percent, its kg to
 * go, its percent and pace, opening Progress (the `today-goal` prototype's verdict C).
 */
export function GoalRow({ progress, onPress }: { progress: GoalProgress; onPress: () => void }) {
  const tint = useTint();
  const percent = Math.round(progress.percent);
  const pace = progress.pace ? PACE_WORDS[progress.pace] : undefined;
  return (
    <View>
      <View className="border-t border-line" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Goal, ${spokenKg(progress.kgToGo)} to go, ${percent} percent${pace ? `, ${pace.toLowerCase()}` : ''}`}
        onPress={onPress}
        android_ripple={useRipple('ink')}
        className="min-h-target min-w-target flex-row items-center gap-grid-2 py-grid-1 ios:active:opacity-60"
      >
        <GoalRing share={progress.percent / 100} size={44} />
        <View className="flex-1">
          <Text className="font-language text-body text-ink">{`Goal · ${kg(progress.kgToGo)} to go`}</Text>
          <Text className="font-language text-label text-ink-mid">
            {pace ? `${percent}% · ${pace}` : `${percent}%`}
          </Text>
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
