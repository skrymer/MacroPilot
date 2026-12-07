import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { estimateForm } from '@/components/estimateForm';
import { useCorrected } from '@/components/LoggedContext';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { gramsForm } from '@/components/gramsForm';
import { OverLine } from '@/components/OverLine';
import { useOverLine } from '@/components/useOverLine';
import { useDiscard } from '@/components/useDiscard';
import { useFirstFault } from '@/components/useFirstFault';
import { useSave } from '@/components/useSave';
import { dateOf } from '@/domain/day';
import {
  correctedGrams,
  estimatedEntry,
  isEstimated,
  type EstimatedEntry,
  type WeighedEntry,
} from '@/domain/entry';
import { useToday } from '@/lifecycle/useToday';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useReading } from '@/storage/useReading';

/** The form of a Weighed Entry, given the entry. */
function GramsForm({ entry }: { entry: WeighedEntry & { id: number } }) {
  const router = useRouter();
  const store = useEntryStore();
  const [, corrected] = useCorrected();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted, isDirty, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(gramsForm),
    defaultValues: { grams: String(entry.grams) },
  });
  // What is being saved is not there to be discarded.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard changes?');
  const day = entry.day === useToday() ? 'today' : 'tomorrow';
  const typed = gramsForm.safeParse({ grams: useWatch({ control, name: 'grams' }) });
  const line = useOverLine(
    () => (typed.success ? correctedGrams(entry, typed.data.grams).calories : undefined),
    day,
    entry.id,
  );
  const save = useSave({
    form: { handleSubmit, setError },
    write: async ({ grams }) => {
      await store.update(entry.id, correctedGrams(entry, grams));
      corrected();
    },
    failed: 'Could not save entry. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      router.back();
    },
  });
  return (
    <FormPage
      title="Correct entry"
      onCancel={() => router.back()}
      fault={formFault({ errors, isSubmitted })}
      line={line ? <OverLine {...line} day={day} /> : undefined}
      action="Save changes"
      onAction={save}
    >
      <FormField control={control} name="grams" label="Weight (g)" keyboardType="decimal-pad" />
    </FormPage>
  );
}

/** The form of an Estimated Entry, given the entry. */
function EstimateForm({ entry }: { entry: EstimatedEntry & { id: number } }) {
  const router = useRouter();
  const store = useEntryStore();
  const [, corrected] = useCorrected();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted, isDirty, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(estimateForm),
    defaultValues: {
      label: entry.label,
      calories: String(entry.calories),
      protein: entry.protein === undefined ? '' : String(entry.protein),
    },
  });
  // What is being saved is not there to be discarded.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard changes?');
  const day = entry.day === useToday() ? 'today' : 'tomorrow';
  const typed = estimateForm.shape.calories.safeParse(useWatch({ control, name: 'calories' }));
  const line = useOverLine(() => (typed.success ? typed.data : undefined), day, entry.id);
  const { scroll, onLayoutOf, show } = useFirstFault(['label', 'calories', 'protein']);
  const save = useSave({
    form: { handleSubmit, setError },
    write: async (estimate) => {
      await store.update(entry.id, estimatedEntry(estimate, entry.day));
      corrected();
    },
    failed: 'Could not save entry. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      router.back();
    },
    onRefused: show,
  });
  return (
    <FormPage
      title="Correct entry"
      onCancel={() => router.back()}
      fault={formFault({ errors, isSubmitted })}
      line={line ? <OverLine {...line} day={day} /> : undefined}
      action="Save changes"
      onAction={save}
      scroll={scroll}
    >
      <View onLayout={onLayoutOf('label')}>
        <FormField control={control} name="label" label="Label" />
      </View>
      <View onLayout={onLayoutOf('calories')}>
        <FormField control={control} name="calories" label="Calories" keyboardType="decimal-pad" />
      </View>
      <View onLayout={onLayoutOf('protein')}>
        <FormField
          control={control}
          name="protein"
          label="Protein (optional)"
          keyboardType="decimal-pad"
        />
      </View>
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
  if (!entry) return null;
  return isEstimated(entry) ? <EstimateForm entry={entry} /> : <GramsForm entry={entry} />;
}
