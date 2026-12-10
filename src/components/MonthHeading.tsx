import { View } from 'react-native';

import { monthWords } from './dayWords';
import { Text } from './Text';
import { TextAction } from './TextAction';

/** A calendar's heading: ‹, the month's name centred, and › while there is a month after to page to. */
export function MonthHeading({
  month,
  onPrevious,
  onNext,
}: {
  /** As `2026-11`. */
  month: string;
  onPrevious: () => void;
  /** Left out on the last month the calendar reaches. */
  onNext?: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between">
      <TextAction label="‹" spoken="Previous month" onPress={onPrevious} />
      <Text className="font-language-bold text-body text-ink">{monthWords(month)}</Text>
      {onNext ? (
        <TextAction label="›" spoken="Next month" onPress={onNext} />
      ) : (
        // The space › keeps on other months, so the heading stays centred.
        <View className="min-w-target" />
      )}
    </View>
  );
}
