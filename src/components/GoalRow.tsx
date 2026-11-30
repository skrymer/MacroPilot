import { Pressable, View } from 'react-native';

import type { GoalProgress, Pace } from '@/domain/progress';

import { kg, spokenKg } from './figures';
import { Text } from './Text';

/** A Pace in the reference's words. */
const PACE_WORDS: Record<Pace, string> = {
  stalled: 'Stalled',
  behind: 'Behind',
  'on pace': 'On pace',
  ahead: 'Ahead',
};

/** The day card's last row while a Goal runs: its kg to go and its percent, opening Progress. */
export function GoalRow({ progress, onPress }: { progress: GoalProgress; onPress: () => void }) {
  const percent = Math.round(progress.percent);
  const pace = progress.pace ? PACE_WORDS[progress.pace] : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Goal, ${spokenKg(progress.kgToGo)} to go, ${percent} percent${pace ? `, ${pace.toLowerCase()}` : ''}`}
      onPress={onPress}
      className="min-h-target min-w-target flex-row items-center gap-grid-2 py-grid-1"
    >
      <View className="flex-1">
        <Text className="font-language text-body text-ink">{`Goal · ${kg(progress.kgToGo)} to go`}</Text>
        <Text className="font-language text-label text-ink-mid">
          {pace ? `${percent}% · ${pace}` : `${percent}%`}
        </Text>
      </View>
    </Pressable>
  );
}
