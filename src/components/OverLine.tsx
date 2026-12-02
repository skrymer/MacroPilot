import { View } from 'react-native';

import type { LogDay } from '@/domain/day';

import { kcal } from './figures';
import { Text } from './Text';

/**
 * Above a form's button, how far past its budget the entry being typed would put the day, in the
 * standing it would reach: a dot, and the words. It never stops the entry.
 */
export function OverLine({
  overKcal,
  standing,
  budgetKcal,
  day,
}: {
  overKcal: number;
  standing: 'slightly over' | 'over budget';
  budgetKcal: number;
  /** The day the entry is for, whose budget it is. */
  day: LogDay;
}) {
  return (
    <View className="flex-row items-center gap-grid-1">
      <View
        className={`h-3 w-3 rounded-full ${standing === 'over budget' ? 'bg-over' : 'bg-slightly-over'}`}
      />
      <Text
        className={`flex-1 font-language-bold text-body ${standing === 'over budget' ? 'text-over' : 'text-slightly-over'}`}
      >
        {`This puts you about ${kcal(overKcal)} over ${day === 'tomorrow' ? 'tomorrow’s' : 'your'} ${kcal(budgetKcal)} budget.`}
      </Text>
    </View>
  );
}
