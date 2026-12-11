import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';

import { DayEntries } from '@/components/DayEntries';
import { DayWeight } from '@/components/DayWeight';
import { MonthCalendar } from '@/components/MonthCalendar';
import { MonthHeading } from '@/components/MonthHeading';
import { MonthJump } from '@/components/MonthJump';
import { monthGridSpan, monthOf } from '@/components/monthGrid';
import { Unreadable } from '@/components/Unreadable';
import { useWeighInDelete } from '@/components/useWeighInDelete';
import { dateOf } from '@/domain/day';
import { isCounting } from '@/domain/profile';
import { isRemovable, weighInOn } from '@/domain/weighIn';
import { useToday } from '@/lifecycle/useToday';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useProfile } from '@/storage/useProfile';
import { useReading } from '@/storage/useReading';
import { useWeighIns } from '@/storage/useWeighIns';

/** History: a calendar of the user's days, and the picked day's weight. */
export default function History() {
  const today = useToday();
  const tomorrow = dateOf('tomorrow', today);
  const router = useRouter();
  const [month, setMonth] = useState(monthOf(today));
  const [picked, setPicked] = useState(today);
  const [jumping, setJumping] = useState(false);
  const { weighIns, readAgain } = useWeighIns();
  const deletion = useWeighInDelete();
  const store = useEntryStore();
  // One read for the six weeks on screen, not one a day.
  const listLogged = useCallback(() => {
    const { from, to } = monthGridSpan(month);
    return store.daysLoggedBetween(from, to);
  }, [store, month]);
  const { found: logged } = useReading(listLogged);
  // Entries are for one who counts calories; until the details are read, no day is claimed logged.
  const { profile } = useProfile();
  const counting = Array.isArray(profile) && isCounting(profile[0]);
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
      <MonthHeading
        month={month}
        last={tomorrow}
        onPage={setMonth}
        onJump={() => setJumping((open) => !open)}
        jumping={jumping}
      />
      {jumping ? (
        <MonthJump
          month={month}
          last={tomorrow}
          onChoose={(chosen) => {
            setMonth(chosen);
            setJumping(false);
          }}
        />
      ) : (
        <MonthCalendar
          month={month}
          picked={picked}
          weighed={weighIns.map(({ day }) => day)}
          logged={counting && Array.isArray(logged) ? logged : []}
          last={tomorrow}
          onPick={setPicked}
        />
      )}
      <DayWeight
        day={picked}
        today={today}
        weightKg={weighIn?.kg}
        fault={deletion.faultOn(picked)}
        onLog={() => router.navigate({ pathname: '/log-weight', params: { day: picked } })}
        onDelete={weighIn && isRemovable(weighIns) ? () => void deletion.begin(weighIn) : undefined}
      />
      {counting ? <DayEntries day={picked} today={today} /> : null}
    </ScrollView>
  );
}
