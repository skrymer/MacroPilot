import { Pressable, View } from 'react-native';

import { monthWords } from './dayWords';
import { monthAfter, monthOf } from './monthGrid';
import { Text } from './Text';
import { TextAction } from './TextAction';

/** A calendar's heading: ‹, the month's name centred, and › while a month after reaches `last`. */
export function MonthHeading({
  month,
  last,
  onPage,
  onJump,
  jumping,
}: {
  /** As `2026-11`. */
  month: string;
  /** The last day the calendar reaches, as `2026-11-29`. */
  last: string;
  /** Called with the month paged to. */
  onPage: (month: string) => void;
  /** Called when the month's name is pressed, to open or close the month and year jump. */
  onJump: () => void;
  /** Whether the month and year jump is open, which turns the heading's arrow up. */
  jumping: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between">
      <TextAction label="‹" spoken="Previous month" onPress={() => onPage(monthAfter(month, -1))} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${monthWords(month)}, choose a month`}
        onPress={onJump}
        className="min-h-target min-w-target flex-row items-center justify-center gap-1 px-2"
      >
        <Text className="font-language-bold text-body text-ink">{monthWords(month)}</Text>
        <Text className="font-language text-label text-ink-mid">{jumping ? '▲' : '▼'}</Text>
      </Pressable>
      {month < monthOf(last) ? (
        <TextAction label="›" spoken="Next month" onPress={() => onPage(monthAfter(month, 1))} />
      ) : (
        // The space › keeps on other months, so the heading stays centred.
        <View className="min-w-target" />
      )}
    </View>
  );
}
