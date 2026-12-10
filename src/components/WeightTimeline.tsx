import { View } from 'react-native';

import type { WeighIn } from '@/domain/weighIn';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { Text } from './Text';

/** Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first. */
export function WeightTimeline(_props: { weighIns: readonly WeighIn[]; today: string }) {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="Your weight" icon={HEADING_ICON.weight} />
      <Text className="font-language text-body text-ink-mid">
        Your weight over time appears here after your next weigh-in.
      </Text>
    </View>
  );
}
