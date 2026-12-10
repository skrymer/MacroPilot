import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { dayWords, monthWords } from '@/components/dayWords';
import { MonthCalendar } from '@/components/MonthCalendar';
import { monthAfter } from '@/components/monthGrid';
import { Text } from '@/components/Text';
import { TextAction } from '@/components/TextAction';
import { FIGURE_SET } from '@/components/figureSet';
import { kg, spokenKg } from '@/components/figures';
import { daysAfter } from '@/domain/day';
import { useToday } from '@/lifecycle/useToday';
import { useWeighIns } from '@/storage/useWeighIns';

/** History: a calendar of the user's days, and the picked day's weight. */
export default function History() {
  const today = useToday();
  const router = useRouter();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState(today);
  const { weighIns } = useWeighIns();
  const weighed = Array.isArray(weighIns) ? weighIns.map(({ day }) => day) : [];
  const pickedKg = Array.isArray(weighIns)
    ? weighIns.find(({ day }) => day === picked)?.kg
    : undefined;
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
        <Text className="font-language-bold text-body text-ink">{monthWords(`${month}-01`)}</Text>
        {month < daysAfter(today, 1).slice(0, 7) ? (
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
        weighed={weighed}
        last={daysAfter(today, 1)}
        onPick={setPicked}
      />
      <Text accessibilityRole="header" className="font-language-bold text-body text-ink">
        {picked === today ? 'Today' : picked > today ? 'Tomorrow' : dayWords(picked)}
      </Text>
      {picked > today ? (
        <Text className="font-language text-body text-ink-mid">Weigh in on the day itself.</Text>
      ) : pickedKg !== undefined ? (
        <View className="flex-row flex-wrap items-center justify-between">
          <Text
            accessibilityLabel={spokenKg(pickedKg)}
            className={`text-body ${FIGURE_SET.weighed}`}
          >
            {kg(pickedKg)}
          </Text>
          <TextAction
            label="Edit"
            spoken={`Edit weight on ${dayWords(picked)}`}
            onPress={() => router.navigate({ pathname: '/log-weight', params: { day: picked } })}
          />
        </View>
      ) : (
        <View className="flex-row flex-wrap items-center justify-between">
          <Text className="font-language text-body text-ink-mid">No weight</Text>
          <TextAction
            label="Add weight"
            onPress={() => router.navigate({ pathname: '/log-weight', params: { day: picked } })}
          />
        </View>
      )}
    </ScrollView>
  );
}
