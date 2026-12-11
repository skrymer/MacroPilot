import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { monthWords, shortMonthWords } from './dayWords';
import { monthOf } from './monthGrid';
import { Text } from './Text';
import { TextAction } from './TextAction';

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
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  return (
    <View>
      <View className="flex-row items-center justify-between">
        <TextAction label="‹" spoken="Previous year" onPress={() => setYear(year - 1)} />
        <Text className="font-language-bold text-body text-ink">{String(year)}</Text>
        {year < Number(last.slice(0, 4)) ? (
          <TextAction label="›" spoken="Next year" onPress={() => setYear(year + 1)} />
        ) : (
          // The space › keeps on other years, so the year stays centred.
          <View className="min-w-target" />
        )}
      </View>
      <View className="flex-row flex-wrap">
        {Array.from({ length: 12 }, (_, n) => {
          const each = `${year}-${String(n + 1).padStart(2, '0')}`;
          const later = each > monthOf(last);
          return (
            <Pressable
              key={each}
              accessibilityRole="button"
              accessibilityLabel={monthWords(each)}
              accessibilityState={{ disabled: later, selected: each === month }}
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
