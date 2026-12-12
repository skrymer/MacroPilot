import { Pressable, View } from 'react-native';

import { DAYS_A_WEEK } from '@/domain/day';

import { dayWords } from './dayWords';
import { monthGrid } from './monthGrid';
import { Text } from './Text';

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * A month's calendar, Monday first: the six weeks holding `month`, as `2026-11`, each day a button
 * heard by its date, the `picked` one, as `2026-11-28`, marked, each `weighed` day heard so, and
 * every day after `last` disabled; a day pressed is handed to `onPick`.
 */
export function MonthCalendar({
  month,
  picked,
  weighed,
  logged,
  last,
  onPick,
}: {
  month: string;
  picked: string;
  weighed: readonly string[];
  /** The days with an entry, each marked with a dot and heard as logged. */
  logged: readonly string[];
  last: string;
  onPick: (day: string) => void;
}) {
  const days = monthGrid(month);
  return (
    <View>
      {/* Each day is heard by its whole date, so the letters over the columns are not read. */}
      <View
        className="flex-row"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {WEEKDAY_LETTERS.map((letter, n) => (
          <Text key={n} className="flex-1 text-center font-language text-label text-ink-mid">
            {letter}
          </Text>
        ))}
      </View>
      {[0, 1, 2, 3, 4, 5].map((week) => (
        <View key={week} className="flex-row">
          {days.slice(week * DAYS_A_WEEK, (week + 1) * DAYS_A_WEEK).map((day) => (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${dayWords(day)}${weighed.includes(day) ? ', weighed' : ''}${logged.includes(day) ? ', logged' : ''}`}
              // Pressable's own `disabled` is heard as disabled too.
              accessibilityState={{ selected: day === picked }}
              disabled={day > last}
              onPress={() => onPick(day)}
              className="min-h-target min-w-target flex-1 items-center justify-center"
            >
              <View
                className={`min-h-9 min-w-9 items-center justify-center rounded-full px-1 ${day === picked ? 'bg-ink' : ''}`}
              >
                <Text
                  className={`font-language text-label ${day === picked ? 'text-ground' : 'text-ink'}`}
                >
                  {String(Number(day.slice(8)))}
                </Text>
              </View>
              <View className="h-2 flex-row items-center">
                {weighed.includes(day) ? (
                  <View className="h-1.5 w-1.5 rounded-full border border-accent-edge" />
                ) : null}
                {logged.includes(day) ? (
                  <View className="h-1.5 w-1.5 rounded-full bg-accent-edge" />
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
