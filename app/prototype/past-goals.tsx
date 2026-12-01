// THROWAWAY: Profile's Past goals, once there are many. See app/prototype/NOTES.md.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardHeading, HEADING_ICON } from '@/components/CardHeading';
import { dateWords } from '@/components/DateField';
import { kcal, kg, kgAWeek } from '@/components/figures';
import { OpeningRow } from '@/components/OpeningRow';
import { usePagePresentation } from '@/components/PageStack';
import { PastGoals } from '@/components/PastGoals';
import { ShowAll } from '@/components/ShowAll';
import { Text } from '@/components/Text';
import type { Goal } from '@/domain/goal';

type Variant = 'A' | 'B';
type Count = '1' | '3' | '7';

/** A man cutting from 93 kg over a year and a half, newest first, as the store gives them. */
const GOALS: Goal[] = [
  {
    setOn: '2026-12-02',
    startKg: 81.5,
    targetKg: 81.4,
    rateKgPerWeek: 0.25,
    reachedOn: '2026-12-02',
  },
  {
    setOn: '2026-10-05',
    startKg: 84.2,
    targetKg: 81.5,
    rateKgPerWeek: 0.5,
    reachedOn: '2026-11-20',
  },
  { setOn: '2026-07-14', startKg: 86.0, targetKg: 84.0, rateKgPerWeek: 0.25 },
  {
    setOn: '2026-05-02',
    startKg: 88.7,
    targetKg: 86.0,
    rateKgPerWeek: 0.5,
    reachedOn: '2026-06-28',
  },
  { setOn: '2026-02-16', startKg: 91.3, targetKg: 88.5, rateKgPerWeek: 0.75 },
  { setOn: '2025-11-03', startKg: 90.1, targetKg: 87.0, rateKgPerWeek: 0.5 },
  { setOn: '2025-08-11', startKg: 93.4, targetKg: 90.0, rateKgPerWeek: 1 },
];

const VARIANTS: { value: Variant; label: string }[] = [
  { value: 'A', label: 'A · now' },
  { value: 'B', label: 'B · a line each' },
];
const COUNTS: { value: Count; label: string }[] = [
  { value: '1', label: '1 goal' },
  { value: '3', label: '3' },
  { value: '7', label: '7' },
];

function Chips<T extends string>({
  chips,
  chosen,
  onChoose,
}: {
  chips: { value: T; label: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-1">
      {chips.map(({ label, value }) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityState={{ selected: chosen === value }}
          onPress={() => onChoose(value)}
          className={`min-h-target min-w-target items-center justify-center rounded-full border border-ink px-3 ${
            chosen === value ? 'bg-ink' : ''
          }`}
        >
          <Text
            className={`font-language-bold text-label ${chosen === value ? 'text-ground' : 'text-ink'}`}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** One past Goal on a line: when it started and its weights, its rate under. */
function GoalLine({ goal }: { goal: Goal }) {
  return (
    <View className="gap-1 py-grid-1">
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

/** B: the row lined up with the card's text, a line a goal between hairlines, five then Show all. */
function OneLineEach({ goals }: { goals: readonly Goal[] }) {
  const [all, setAll] = useState(false);
  return (
    // OpeningRow pads itself as a row of a card with no padding; this card has its own.
    <View className="-mx-grid-2">
      <OpeningRow
        opened={
          <View>
            {(all ? goals : goals.slice(0, 5)).map((goal, place) => (
              <View key={place}>
                {/* Hairline insets itself for a card with no padding; here the row already has it. */}
                <View className="border-t border-line" />
                <GoalLine goal={goal} />
              </View>
            ))}
            {goals.length > 5 ? (
              <>
                <View className="border-t border-line" />
                <View className="-mx-grid-2">
                  <ShowAll
                    label={all ? 'Show less' : `Show all ${goals.length}`}
                    opens={all ? 'up' : 'down'}
                    onPress={() => setAll(!all)}
                  />
                </View>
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

export default function PastGoalsPrototype() {
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === 'B' ? 'B' : 'A');
  const [count, setCount] = useState<Count>('7');
  const goals = GOALS.slice(0, Number(count));
  const page = usePagePresentation();
  return (
    <>
      <Stack.Screen options={{ ...page, title: 'Profile' }} />
      <ScrollView
        className="flex-1 bg-ground"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-grid-2 px-page pb-16 pt-grid-2"
      >
        <View className="gap-1 rounded-2xl border border-line bg-surface p-2">
          <Chips chips={VARIANTS} chosen={variant} onChoose={setVariant} />
          <Chips chips={COUNTS} chosen={count} onChoose={setCount} />
        </View>
        <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
          <CardHeading title="Goal" icon={HEADING_ICON.goal} />
          <View>
            <Text className="font-weighed text-title text-ink">{`81.0 → ${kg(79)}`}</Text>
            <Text className="font-language text-label text-ink-mid">
              {`${kgAWeek(0.5)}, ${kcal(550)} a day under maintenance`}
            </Text>
          </View>
          <Button label="Change goal" onPress={() => undefined} secondary />
          {/* Remounted per variant and count, so each opens closed as it would. */}
          <View key={`${variant}-${count}`}>
            {variant === 'A' ? <PastGoals goals={goals} /> : <OneLineEach goals={goals} />}
          </View>
        </View>
      </ScrollView>
    </>
  );
}
