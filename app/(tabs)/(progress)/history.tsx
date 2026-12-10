import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { DayWeight } from '@/components/DayWeight';
import { dayWords } from '@/components/dayWords';
import { MonthCalendar } from '@/components/MonthCalendar';
import { MonthHeading } from '@/components/MonthHeading';
import { monthAfter, monthOf } from '@/components/monthGrid';
import { Unreadable } from '@/components/Unreadable';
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
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <MonthHeading
        month={month}
        onPrevious={() => setMonth(monthAfter(month, -1))}
        onNext={month < monthOf(tomorrow) ? () => setMonth(monthAfter(month, 1)) : undefined}
      />
      <MonthCalendar
        month={month}
        picked={picked}
        weighed={weighIns.map(({ day }) => day)}
        last={tomorrow}
        onPick={setPicked}
      />
      <DayWeight
        heading={picked === today ? 'Today' : picked === tomorrow ? 'Tomorrow' : dayWords(picked)}
        day={picked}
        weightKg={weighInOn(weighIns, picked)?.kg}
        // Tomorrow is the one day after today the calendar reaches; a weigh-in waits for it.
        ahead={picked === tomorrow}
        onLog={() => router.navigate({ pathname: '/log-weight', params: { day: picked } })}
      />
    </ScrollView>
  );
}
