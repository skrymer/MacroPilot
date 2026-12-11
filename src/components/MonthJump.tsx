import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { monthWords, shortMonthWords } from './dayWords';
import { monthAfter, monthOf, yearOf } from './monthGrid';
import { Pager } from './Pager';
import { Text } from './Text';

/**
 * A month and year jump: ‹ and the year, from the one holding `month`, as `2026-11`, then its twelve
 * months; the one pressed is handed to `onChoose`.
 */
export function MonthJump({
  month,
  last,
  onChoose,
}: {
  month: string;
  /** The last day the calendar reaches, as `2026-11-29`. */
  last: string;
  onChoose: (month: string) => void;
}) {
  const [year, setYear] = useState(yearOf(month));
  const lastMonth = monthOf(last);
  return (
    <View>
      <Pager
        previous="Previous year"
        next={year < yearOf(last) ? 'Next year' : undefined}
        onPrevious={() => setYear(year - 1)}
        onNext={() => setYear(year + 1)}
      >
        <Text className="font-language-bold text-body text-ink">{String(year)}</Text>
      </Pager>
      <View className="flex-row flex-wrap">
        {Array.from({ length: 12 }, (_, n) => {
          const each = monthAfter(`${year}-01`, n);
          const later = each > lastMonth;
          const shown = each === month;
          return (
            <Pressable
              key={each}
              accessibilityRole="button"
              accessibilityLabel={monthWords(each)}
              // Pressable's own `disabled` is heard as disabled too.
              accessibilityState={{ selected: shown }}
              disabled={later}
              onPress={() => onChoose(each)}
              className={`min-h-target min-w-target basis-1/4 items-center justify-center rounded-full ${each === month ? 'bg-ink' : ''}`}
            >
              <Text
                className={`font-language text-body ${each === month ? 'text-ground' : later ? 'text-ink-dim' : 'text-ink'}`}
              >
                {shortMonthWords(each)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
