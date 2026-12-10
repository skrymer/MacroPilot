import { View } from 'react-native';

import type { WeighIn } from '@/domain/weighIn';

import { Text } from './Text';

/** Progress's *Your weight*: the Weight Timeline (CONTEXT.md), from weigh-ins oldest first. */
export function WeightTimeline(_props: { weighIns: readonly WeighIn[]; today: string }) {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <Text className="font-language text-body text-ink-mid">
        Your weight over time appears here after your next weigh-in.
      </Text>
    </View>
  );
}
