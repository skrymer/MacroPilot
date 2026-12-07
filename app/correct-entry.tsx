import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { gramsForm } from '@/components/gramsForm';
import { useSave } from '@/components/useSave';
import { dateOf } from '@/domain/day';
import { correctedGrams, isEstimated, type WeighedEntry } from '@/domain/entry';
import { useToday } from '@/lifecycle/useToday';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';

/** The form of a Weighed Entry, given the entry. */
function GramsForm({ entry }: { entry: WeighedEntry & { id: number } }) {
  const router = useRouter();
  const store = useEntryStore();
  const { control, handleSubmit, setError } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(gramsForm),
    defaultValues: { grams: String(entry.grams) },
  });
  const save = useSave({
    form: { handleSubmit, setError },
    write: ({ grams }) => store.update(entry.id, correctedGrams(entry, grams)),
    failed: 'Could not save entry. What you typed is still here.',
    leave: () => router.back(),
  });
  return (
    <FormPage
      title="Correct entry"
      onCancel={() => router.back()}
      action="Save changes"
      onAction={save}
    >
      <FormField control={control} name="grams" label="Weight (g)" keyboardType="decimal-pad" />
    </FormPage>
  );
}

/** Correct entry, from the row of an entry of today or tomorrow (CONTEXT.md, *Entry*). */
export default function CorrectEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useEntryStore();
  const today = useToday();
  const list = useCallback(async () => {
    const tomorrow = dateOf('tomorrow', today);
    return [...(await store.listOn(today)), ...(await store.listOn(tomorrow))];
  }, [store, today]);
  const { found } = useReading(list);
  const entry = Array.isArray(found) ? found.find((kept) => String(kept.id) === id) : undefined;
  return entry && !isEstimated(entry) ? <GramsForm entry={entry} /> : null;
}
