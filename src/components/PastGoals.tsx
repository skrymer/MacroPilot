import { View } from 'react-native';

import type { Goal } from '@/domain/goal';

import { dateWords } from './DateField';
import { kg, kgAWeek } from './figures';
import { OpeningRow } from './OpeningRow';
import { Text } from './Text';

/** One of a past Goal's figures, its label over it. */
function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-name flex-1">
      <Text className="font-language text-label text-ink-mid">{label}</Text>
      <Text className="font-language text-body text-ink">{value}</Text>
    </View>
  );
}

/**
 * *Past goals (n)*, opening in place to each ended Goal's target, rate, start weight and start date,
 * newest first: rows, never a card each (the reference's `GoalSection`).
 */
export function PastGoals({ goals }: { goals: readonly Goal[] }) {
  return (
    <OpeningRow
      opened={
        <View className="gap-grid-2 pt-grid-1">
          {/* By place: two Goals can share a day and a target, and the list only grows at its head. */}
          {goals.map((goal, place) => (
            <View key={place} className="flex-row flex-wrap gap-grid-1">
              <Figure label="Target weight" value={kg(goal.targetKg)} />
              <Figure label="Rate" value={kgAWeek(goal.rateKgPerWeek)} />
              <Figure label="Start weight" value={kg(goal.startKg)} />
              <Figure label="Started" value={dateWords(goal.setOn)} />
            </View>
          ))}
        </View>
      }
    >
      <Text className="font-language text-body text-ink">{`Past goals (${goals.length})`}</Text>
    </OpeningRow>
  );
}
