import { useState } from 'react';
import { View } from 'react-native';

import type { Goal } from '@/domain/goal';

import { dateWords } from './DateField';
import { kg, kgAWeek } from './figures';
import { OpeningRow } from './OpeningRow';
import { ShowAll } from './ShowAll';
import { Text } from './Text';

/** One past Goal on a line: when it started and its weights, its rate under. */
function GoalLine({ goal }: { goal: Goal }) {
  return (
    <View className="gap-1">
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text className="font-language text-body text-ink">{dateWords(goal.setOn)}</Text>
        <Text className="ml-auto font-weighed text-body text-ink">
          {`${goal.startKg.toFixed(1)} → ${kg(goal.targetKg)}`}
        </Text>
      </View>
      <Text className="font-language text-label text-ink-mid">{kgAWeek(goal.rateKgPerWeek)}</Text>
    </View>
  );
}

/**
 * *Past goals (n)*, opening in place to each ended Goal's target, rate, start weight and start date,
 * newest first: rows, never a card each (the reference's `GoalSection`).
 */
export function PastGoals({ goals }: { goals: readonly Goal[] }) {
  const [all, setAll] = useState(false);
  return (
    // OpeningRow pads itself as a row of a card with no padding; the Goal card has its own, which
    // stood the row 16 dp in from the card's text.
    <View className="-mx-grid-2">
      <OpeningRow
        opened={
          <View className="gap-grid-2 pt-grid-1">
            {/* By place: two Goals can share a day and a target, and the list only grows at its head. */}
            {(all ? goals : goals.slice(0, 5)).map((goal, place) => (
              <GoalLine key={place} goal={goal} />
            ))}
            {goals.length > 5 ? (
              <ShowAll
                label={all ? 'Show less' : `Show all ${goals.length}`}
                opens={all ? 'up' : 'down'}
                onPress={() => setAll(!all)}
              />
            ) : null}
          </View>
        }
      >
        <Text className="font-language text-body text-ink">{`Past goals (${goals.length})`}</Text>
      </OpeningRow>
    </View>
  );
}
