import type { ReactNode } from 'react';
import { View } from 'react-native';

import { CardHeading, HEADING_ICON } from './CardHeading';

/** Profile's Goal card, its heading first, around whatever it says. */
export function GoalFrame({ children }: { children: ReactNode }) {
  return (
    <View className="gap-grid-2 rounded-card bg-surface p-grid-2">
      <CardHeading title="Goal" icon={HEADING_ICON.goal} />
      {children}
    </View>
  );
}
