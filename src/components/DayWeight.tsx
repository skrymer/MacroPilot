import { View } from 'react-native';

import { dateOf } from '@/domain/day';

import { dayWords } from './dayWords';
import { Failure } from './Failure';
import { FIGURE_SET } from './figureSet';
import { kg, spokenKg } from './figures';
import { Text } from './Text';
import { TextAction } from './TextAction';

/** Under a calendar, the picked day's weigh-in: its heading, then its weight and Edit, No weight
 * and Add weight, or, for tomorrow, a note and neither. */
export function DayWeight({
  day,
  today,
  weightKg,
  onLog,
  onDelete,
  fault,
}: {
  /** As `2026-11-24`. */
  day: string;
  today: string;
  /** Undefined when the day has no weigh-in. */
  weightKg?: number;
  /** Opens Log weight on the day. */
  onLog: () => void;
  /** Deletes the day's weigh-in; undefined where it may not be, which offers no Delete. */
  onDelete?: () => void;
  /** Why the day's weigh-in is still there, after a delete that failed. */
  fault?: string;
}) {
  const tomorrow = dateOf('tomorrow', today);
  return (
    <>
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        {day === today ? 'Today' : day === tomorrow ? 'Tomorrow' : dayWords(day)}
      </Text>
      {/* Tomorrow is the one day after today a calendar reaches; a weigh-in waits for it. */}
      {day === tomorrow ? (
        <Text className="font-language text-body text-ink-mid">Weigh in on the day itself.</Text>
      ) : (
        <>
          {fault ? <Failure words={fault} /> : null}
          <View className="flex-row flex-wrap items-center justify-between">
            {weightKg !== undefined ? (
              <>
                <Text
                  accessibilityLabel={spokenKg(weightKg)}
                  className={`text-body ${FIGURE_SET.weighed}`}
                >
                  {kg(weightKg)}
                </Text>
                <View className="flex-row gap-grid-2">
                  <TextAction
                    label="Edit"
                    spoken={`Edit weight on ${dayWords(day)}`}
                    onPress={onLog}
                  />
                  {onDelete ? (
                    <TextAction
                      label="Delete"
                      spoken={`Delete weight on ${dayWords(day)}`}
                      onPress={onDelete}
                    />
                  ) : null}
                </View>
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
        </>
      )}
    </>
  );
}
