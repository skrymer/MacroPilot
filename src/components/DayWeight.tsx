import { View } from 'react-native';

import { dayWords } from './dayWords';
import { FIGURE_SET } from './figureSet';
import { kg, spokenKg } from './figures';
import { Text } from './Text';
import { TextAction } from './TextAction';

/** Under a calendar, the picked day's weigh-in: its heading, then its weight and Edit, No weight
 * and Add weight, or, for a day still to come, a note and neither. */
export function DayWeight({
  heading,
  day,
  weightKg,
  ahead,
  onLog,
}: {
  /** Today, Tomorrow, or the day's date. */
  heading: string;
  /** As `2026-11-24`. */
  day: string;
  /** Undefined when the day has no weigh-in. */
  weightKg?: number;
  /** A day a weigh-in waits for. */
  ahead: boolean;
  /** Opens Log weight on the day. */
  onLog: () => void;
}) {
  return (
    <>
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        {heading}
      </Text>
      {ahead ? (
        <Text className="font-language text-body text-ink-mid">Weigh in on the day itself.</Text>
      ) : (
        <View className="flex-row flex-wrap items-center justify-between">
          {weightKg !== undefined ? (
            <>
              <Text
                accessibilityLabel={spokenKg(weightKg)}
                className={`text-body ${FIGURE_SET.weighed}`}
              >
                {kg(weightKg)}
              </Text>
              <TextAction label="Edit" spoken={`Edit weight on ${dayWords(day)}`} onPress={onLog} />
            </>
          ) : (
            // jscpd:ignore-start: the look-back prototype drew this row; it is retired with epic 7.
            <>
              <Text className="font-language text-body text-ink-mid">No weight</Text>
              <TextAction label="Add weight" onPress={onLog} />
            </>
            // jscpd:ignore-end
          )}
        </View>
      )}
    </>
  );
}
