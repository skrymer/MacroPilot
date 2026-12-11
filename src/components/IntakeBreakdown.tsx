import { View } from 'react-native';

import { CardHeading, HEADING_ICON } from './CardHeading';

/** Progress's *What you're eating*: the Intake Breakdown (DESIGN.md, *What you're eating*). */
export function IntakeBreakdown() {
  return (
    <View className="gap-grid-1 rounded-card bg-surface p-grid-2">
      <CardHeading title="What you’re eating" icon={HEADING_ICON.breakdown} />
    </View>
  );
}
