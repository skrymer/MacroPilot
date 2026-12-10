import { useState } from 'react';
import { View } from 'react-native';

import type { WeighIn } from '@/domain/weighIn';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { Segments } from './Segments';
import { Text } from './Text';

/** The windows *Days shown* offers, in days ending today. */
const DAYS_SHOWN = [
  { label: '28 days', value: '28' },
  { label: '90 days', value: '90' },
] as const;

/**
 * Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first, drawn from
 * the second Weigh-in.
 */
export function WeightTimeline({ weighIns }: { weighIns: readonly WeighIn[]; today: string }) {
  const [daysShown, setDaysShown] = useState<'28' | '90'>('28');
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Your weight" icon={HEADING_ICON.weight} />
      {weighIns.length < 2 ? (
        <Text className="font-language text-body text-ink-mid">
          Your weight over time appears here after your next weigh-in.
        </Text>
      ) : (
        <Segments
          label="Days shown"
          options={DAYS_SHOWN}
          value={daysShown}
          onChange={setDaysShown}
        />
      )}
    </View>
  );
}
