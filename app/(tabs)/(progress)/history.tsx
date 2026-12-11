import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView } from 'react-native';

import { useAsk } from '@/components/AskContext';
import { DayWeight } from '@/components/DayWeight';
import { dayWords } from '@/components/dayWords';
import { kg } from '@/components/figures';
import { MonthCalendar } from '@/components/MonthCalendar';
import { MonthHeading } from '@/components/MonthHeading';
import { monthOf } from '@/components/monthGrid';
import { Unreadable } from '@/components/Unreadable';
import { dateOf } from '@/domain/day';
import { isRemovable, weighInOn } from '@/domain/weighIn';
import { useToday } from '@/lifecycle/useToday';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useWeighIns } from '@/storage/useWeighIns';

/** History: a calendar of the user's days, and the picked day's weight. */
export default function History() {
  const today = useToday();
  const tomorrow = dateOf('tomorrow', today);
  const router = useRouter();
  const [month, setMonth] = useState(monthOf(today));
  const [picked, setPicked] = useState(today);
  const { weighIns, readAgain } = useWeighIns();
  const ask = useAsk();
  const reviewing = useReviewingStore();
  // The day whose delete failed, which says so while it is picked.
  const [failedOn, setFailedOn] = useState<string>();
  // One delete at a time, from the question to its landing.
  const deleting = useRef(false);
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
  const weighIn = weighInOn(weighIns, picked);
  return (
    // The page's root, or iOS's large title does not follow its scroll.
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-grid-2 px-page py-grid-2"
    >
      <MonthHeading month={month} last={tomorrow} onPage={setMonth} />
      <MonthCalendar
        month={month}
        picked={picked}
        weighed={weighIns.map(({ day }) => day)}
        last={tomorrow}
        onPick={setPicked}
      />
      <DayWeight
        day={picked}
        today={today}
        weightKg={weighIn?.kg}
        fault={failedOn === picked ? 'Could not delete weigh-in' : undefined}
        onLog={() => router.navigate({ pathname: '/log-weight', params: { day: picked } })}
        onDelete={
          weighIn && isRemovable(weighIns)
            ? async () => {
                if (deleting.current) return;
                deleting.current = true;
                const goesOn = await ask.ask({
                  title: 'Delete this weigh-in?',
                  message: `${kg(weighIn.kg)} on ${dayWords(picked)} will be removed, and your trend re-derives without it.`,
                  loses: 'Delete',
                });
                if (goesOn) {
                  setFailedOn(undefined);
                  try {
                    await reviewing.removeWeighIn(picked, today);
                  } catch {
                    setFailedOn(picked);
                  }
                }
                deleting.current = false;
              }
            : undefined
        }
      />
    </ScrollView>
  );
}
