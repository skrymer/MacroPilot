import { useRouter } from 'expo-router';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import type { Entry } from '@/domain/entry';
import { useEntryStore } from '@/storage/EntryStoreContext';

import { useCorrected } from './LoggedContext';
import { useDiscard } from './useDiscard';
import { useSave } from './useSave';

/**
 * Corrects the entry `id` to what a form says, and leaves the page: asks before a changed form is
 * left, says Today's lists are to be read again, and keeps what was typed when the save fails.
 */
export function useCorrectEntry<Typed extends FieldValues, Said>({
  form,
  id,
  entryOf,
  onRefused,
}: {
  form: Pick<UseFormReturn<Typed, unknown, Said>, 'handleSubmit' | 'setError' | 'formState'>;
  id: number;
  entryOf: (said: Said) => Entry;
  onRefused?: Parameters<typeof useSave<Typed, Said>>[0]['onRefused'];
}) {
  const router = useRouter();
  const store = useEntryStore();
  const [, corrected] = useCorrected();
  const { isDirty, isSubmitting } = form.formState;
  // What is being saved is not there to be discarded.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard changes?');
  const save = useSave({
    form,
    write: async (said) => {
      await store.update(id, entryOf(said));
      corrected();
    },
    failed: 'Could not save entry. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      router.back();
    },
    onRefused,
  });
  return { save, cancel: () => router.back() };
}
