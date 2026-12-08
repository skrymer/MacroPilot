import { useRouter } from 'expo-router';
import type { FieldErrors, FieldValues, UseFormReturn } from 'react-hook-form';

import { dateOf, type LogDay } from '@/domain/day';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useEntryStore } from '@/storage/EntryStoreContext';

import { useLogged, type Logged } from './LoggedContext';
import { useSave } from './useSave';

/** Logs the entry a form says, on the phone's day when it is saved and not when the form was opened. */
export function useLogEntry<Typed extends FieldValues, Said>({
  form,
  day,
  entryOn,
  letGo,
  onRefused,
}: {
  form: Pick<UseFormReturn<Typed, unknown, Said>, 'handleSubmit' | 'setError'>;
  day: LogDay;
  entryOn: (said: Said, day: string) => Logged;
  /** What `useDiscard` gives back: the entry is kept, so leaving asks nothing. */
  letGo?: () => void;
  onRefused?: (faults: FieldErrors<Typed>) => void;
}) {
  const router = useRouter();
  const clock = useClock();
  const store = useEntryStore();
  const [, setLogged] = useLogged();
  const leave = () => router.dismissTo('/log');
  const log = useSave({
    form,
    write: async (said) => {
      const logged = entryOn(said, dateOf(day, dayAt(clock, clock.now())));
      await store.add(logged.entry);
      setLogged(logged);
    },
    failed: 'Could not save entry. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo?.();
      leave();
    },
    onRefused,
  });
  return { log, leave };
}
