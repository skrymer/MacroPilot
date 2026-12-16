import { useRouter } from 'expo-router';
import type { FieldValues } from 'react-hook-form';

import { dateOf, type LogDay } from '@/domain/day';
import { useClock } from '@/lifecycle/ClockContext';
import { dayAt } from '@/lifecycle/dayAt';
import { useEntryStore } from '@/storage/EntryStoreContext';

import { useLogged, type Logged } from './LoggedContext';
import { useFormSave } from './useSave';

/** The entry a form says, added as it stands; or a save of its own that says what it logged. */
export type Logging<Said> =
  | { entryOn: (said: Said, day: string) => Logged }
  | { logOn: (said: Said, day: string) => Promise<Logged> };

/** Logs the entry a form says, on the phone's day when it is saved and not when the form was opened. */
export function useLogEntry<Typed extends FieldValues, Said>({
  form,
  day,
  discard,
  ...logging
}: {
  form: Parameters<typeof useFormSave<Typed, Said>>[0]['form'];
  day: LogDay;
  /** What is asked before what was typed is left. */
  discard: string;
} & Logging<Said>) {
  const router = useRouter();
  const clock = useClock();
  const store = useEntryStore();
  const [, setLogged] = useLogged();
  const leave = () => router.dismissTo('/log');
  const logOn =
    'logOn' in logging
      ? logging.logOn
      : async (said: Said, on: string) => {
          const logged = logging.entryOn(said, on);
          await store.add(logged.entry);
          return logged;
        };
  const log = useFormSave({
    form,
    discard,
    write: async (said) => {
      setLogged(await logOn(said, dateOf(day, dayAt(clock, clock.now()))));
    },
    failed: 'Could not save entry. What you typed is still here.',
    leave,
  });
  return { log, leave };
}
