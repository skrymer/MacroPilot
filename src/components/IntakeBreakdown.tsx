import { View } from 'react-native';

import { intakeBreakdown, intakeWindow } from '@/domain/intakeBreakdown';
import { useToday } from '@/lifecycle/useToday';
import { useEntriesBetween } from '@/storage/useEntriesBetween';

import { CardHeading, HEADING_ICON } from './CardHeading';
import { Text } from './Text';

/** Progress's *What you're eating*: the Intake Breakdown (DESIGN.md, *What you're eating*). */
export function IntakeBreakdown() {
  const { from, to } = intakeWindow(useToday(), 'week');
  const { entries } = useEntriesBetween(from, to);
  const shares = Array.isArray(entries) ? intakeBreakdown(entries).shares : [];
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="What you’re eating" icon={HEADING_ICON.breakdown} />
      {shares.map((share) => (
        <Text key={share.name} className="font-language text-body text-ink">
          {share.name}
        </Text>
      ))}
    </View>
  );
}
