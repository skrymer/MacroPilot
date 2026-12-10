import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { dayWords, monthWords } from '@/components/dayWords';
import { MonthCalendar } from '@/components/MonthCalendar';
import { monthAfter, monthOf } from '@/components/monthGrid';
import { Text } from '@/components/Text';
import { TextAction } from '@/components/TextAction';
import { Unreadable } from '@/components/Unreadable';
import { FIGURE_SET } from '@/components/figureSet';
import { kg, spokenKg } from '@/components/figures';
import { dateOf } from '@/domain/day';
import { weighInOn } from '@/domain/weighIn';
import { useToday } from '@/lifecycle/useToday';
import { useWeighIns } from '@/storage/useWeighIns';

/** History: a calendar of the user's days, and the picked day's weight. */
export default function History() {
  const today = useToday();
  const tomorrow = dateOf('tomorrow', today);
  const router = useRouter();
  const [month, setMonth] = useState(monthOf(today));
  const [picked, setPicked] = useState(today);
  const { weighIns, readAgain } = useWeighIns();
  if (weighIns === 'unreadable') {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="px-page py-grid-2"
      >
        <Unreadable words="Couldn’t load your weight" onRetry={() => void readAgain()} />
      </ScrollView>
    );
  }
  // Nothing before the first read, which is quick (DESIGN.md, *Asking and telling*).
  if (weighIns === 'unread') return null;
  const pickedKg = weighInOn(weighIns, picked)?.kg;
  const openLogWeight = () => router.navigate({ pathname: '/log-weight', params: { day: picked } });
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <View className="flex-row items-center justify-between">
        <TextAction
          label="‹"
          spoken="Previous month"
          onPress={() => setMonth(monthAfter(month, -1))}
        />
        <Text className="font-language-bold text-body text-ink">{monthWords(month)}</Text>
        {month < monthOf(tomorrow) ? (
          <TextAction
            label="›"
            spoken="Next month"
            onPress={() => setMonth(monthAfter(month, 1))}
          />
        ) : (
          // The space › keeps on other months, so the heading stays centred.
          <View className="min-w-target" />
        )}
      </View>
      <MonthCalendar
        month={month}
        picked={picked}
        weighed={weighIns.map(({ day }) => day)}
        last={tomorrow}
        onPick={setPicked}
      />
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        {picked === today ? 'Today' : picked === tomorrow ? 'Tomorrow' : dayWords(picked)}
      </Text>
      {/* Tomorrow is the one day after today the calendar reaches; a weigh-in waits for it. */}
      {picked === tomorrow ? (
        <Text className="font-language text-body text-ink-mid">Weigh in on the day itself.</Text>
      ) : (
        <View className="flex-row flex-wrap items-center justify-between">
          {pickedKg !== undefined ? (
            <>
              <Text
                accessibilityLabel={spokenKg(pickedKg)}
                className={`text-body ${FIGURE_SET.weighed}`}
              >
                {kg(pickedKg)}
              </Text>
              <TextAction
                label="Edit"
                spoken={`Edit weight on ${dayWords(picked)}`}
                onPress={openLogWeight}
              />
            </>
          ) : (
            // jscpd:ignore-start: the look-back prototype drew this row; it is retired with epic 7.
            <>
              <Text className="font-language text-body text-ink-mid">No weight</Text>
              <TextAction label="Add weight" onPress={openLogWeight} />
            </>
            // jscpd:ignore-end
          )}
        </View>
      )}
    </ScrollView>
  );
}
