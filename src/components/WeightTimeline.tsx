import { useState } from 'react';
import { View } from 'react-native';

import { weightTimeline, type TimelineDay } from '@/domain/timeline';
import type { WeighIn } from '@/domain/weighIn';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { dayWords } from './dayWords';
import { kg } from './figures';
import { Segments } from './Segments';
import { Text } from './Text';

/** The windows *Days shown* offers, in days ending today. */
const DAYS_SHOWN = [
  { label: '28 days', value: '28' },
  { label: '90 days', value: '90' },
] as const;

/** A day read under the chart: the day, its Weigh-in or *no weigh-in*, and the trend. */
const readout = ({ day, kg: weight, trend }: TimelineDay) =>
  `${dayWords(day)} · ${weight === undefined ? 'no weigh-in' : kg(weight)} · trend ${kg(trend as number)}`;

/**
 * Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first, drawn from
 * the second Weigh-in.
 */
export function WeightTimeline({
  weighIns,
  today,
}: {
  weighIns: readonly WeighIn[];
  today: string;
}) {
  const [daysShown, setDaysShown] = useState<'28' | '90'>('28');
  const days = weightTimeline(weighIns, today, Number(daysShown));
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Your weight" icon={HEADING_ICON.weight} />
      {weighIns.length < 2 ? (
        <Text className="font-language text-body text-ink-mid">
          Your weight over time appears here after your next weigh-in.
        </Text>
      ) : (
        <>
          <Segments
            label="Days shown"
            options={DAYS_SHOWN}
            value={daysShown}
            onChange={setDaysShown}
          />
          <View
            accessible
            accessibilityLabel={`Your weight over ${days.length} days. ${readout(days[days.length - 1] as TimelineDay)}`}
          />
          <Text className="font-language text-label text-ink">
            {readout(days[days.length - 1] as TimelineDay)}
          </Text>
          <View className="flex-row flex-wrap gap-x-grid-2">
            <Text className="font-language text-label text-ink-mid">Trend</Text>
            <Text className="font-language text-label text-ink-mid">Weigh-ins</Text>
          </View>
        </>
      )}
    </View>
  );
}
