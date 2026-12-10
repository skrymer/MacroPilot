import { useRouter } from 'expo-router';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import type { Entry } from '@/domain/entry';
import { useEntryStore } from '@/storage/EntryStoreContext';

import { useCorrected } from './LoggedContext';
import { useFormSave, type useSave } from './useSave';

/**
 * Corrects the entry `id` to what a form says, and leaves the page: asks before a changed form is
 * left, says Today's lists are to be read again, and keeps what was typed when the save fails.
 */
export function useCorrectEntry<Typed extends FieldValues, Said>({
  form,
  id,
  entryOf,
}: {
  form: Parameters<typeof useSave<Typed, Said>>[0]['form'] &
    Pick<UseFormReturn<Typed, unknown, Said>, 'formState'>;
  id: number;
  entryOf: (said: Said) => Entry;
}) {
  const router = useRouter();
  const store = useEntryStore();
  const [, corrected] = useCorrected();
  const save = useFormSave({
    form,
    discard: 'Discard changes?',
    write: async (said) => {
      await store.update(id, entryOf(said));
      corrected();
    },
    failed: 'Could not save entry. What you typed is still here.',
    leave: () => router.back(),
  });
  return { save, cancel: () => router.back() };
}
