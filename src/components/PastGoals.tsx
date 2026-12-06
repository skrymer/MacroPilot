import { useState } from 'react';
import { View } from 'react-native';

import type { Goal } from '@/domain/goal';

import { dateWords } from './DateField';
import { kgAWeek, kgFromTo, oneDecimal, spokenKg, spokenKgAWeek } from './figures';
import { Hairline } from './Hairline';
import { OpeningRow } from './OpeningRow';
import { ShowAll } from './ShowAll';
import { Text } from './Text';

/** How many past Goals show before the card's own Show all. */
const SHOWN = 5;

/** One past Goal on a line: when it started and its weights, its rate under. */
function GoalLine({ goal }: { goal: Goal }) {
  return (
    <View
      accessible
      accessibilityLabel={`Set ${dateWords(goal.setOn)}, ${oneDecimal(goal.startKg)} to ${spokenKg(goal.targetKg)}, ${spokenKgAWeek(goal.rateKgPerWeek)}`}
      className="gap-1 px-grid-2 py-grid-1"
    >
      <View className="flex-row flex-wrap items-center justify-between gap-x-grid-2">
        <Text className="font-language text-body text-ink">{dateWords(goal.setOn)}</Text>
        <Text className="ml-auto font-weighed text-body text-ink">
          {kgFromTo(goal.startKg, goal.targetKg)}
        </Text>
      </View>
      <Text className="font-language text-label text-ink-mid">{kgAWeek(goal.rateKgPerWeek)}</Text>
    </View>
  );
}

/**
 * *Past goals (n)*, opening in place to a line an ended Goal, newest first, five then *Show all*:
 * rows, never a card each (the reference's `GoalSection`; DESIGN.md, the Goal card on Profile).
 */
export function PastGoals({ goals }: { goals: readonly Goal[] }) {
  const [all, setAll] = useState(false);
  return (
    // The row and its list pad themselves as rows of a card with no padding do (OpeningRow,
    // Hairline, ShowAll); taking the Goal card's own padding back lines them up with its text.
    <View className="-mx-grid-2">
      <OpeningRow
        // Under the row's button, not in it: inside, a screen reader heard every goal as the row's
        // name, and could not reach Show all.
        below={
          <View>
            {/* By place: two Goals can share a day and a target, and the list only grows at its head. */}
            {(all ? goals : goals.slice(0, SHOWN)).map((goal, place) => (
              <View key={place}>
                <Hairline />
                <GoalLine goal={goal} />
              </View>
            ))}
            {goals.length > SHOWN ? (
              <>
                <Hairline />
                <ShowAll
                  label={all ? 'Show less' : `Show all ${goals.length}`}
                  opens={all ? 'up' : 'down'}
                  onPress={() => setAll(!all)}
                />
              </>
            ) : null}
          </View>
        }
      >
        <Text className="font-language text-body text-ink">{`Past goals (${goals.length})`}</Text>
      </OpeningRow>
    </View>
  );
}
