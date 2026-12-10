import { useRouter } from 'expo-router';
import type { FieldValues } from 'react-hook-form';

import { dateOf, type LogDay } from '@/domain/day';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useEntryStore } from '@/storage/EntryStoreContext';

import { useLogged, type Logged } from './LoggedContext';
import { useFormSave } from './useSave';

/** Logs the entry a form says, on the phone's day when it is saved and not when the form was opened. */
export function useLogEntry<Typed extends FieldValues, Said>({
  form,
  day,
  entryOn,
  discard,
}: {
  form: Parameters<typeof useFormSave<Typed, Said>>[0]['form'];
  day: LogDay;
  entryOn: (said: Said, day: string) => Logged;
  /** What is asked before what was typed is left. */
  discard: string;
}) {
  const router = useRouter();
  const clock = useClock();
  const store = useEntryStore();
  const [, setLogged] = useLogged();
  const leave = () => router.dismissTo('/log');
  const log = useFormSave({
    form,
    discard,
    write: async (said) => {
      const logged = entryOn(said, dateOf(day, dayAt(clock, clock.now())));
      await store.add(logged.entry);
      setLogged(logged);
    },
    failed: 'Could not save entry. What you typed is still here.',
    leave,
  });
  return { log, leave };
}
