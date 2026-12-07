import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { estimateForm } from '@/components/estimateForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormHeader } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { gramsForm } from '@/components/gramsForm';
import { OverLine } from '@/components/OverLine';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useOverLine } from '@/components/useOverLine';
import { useCorrectEntry } from '@/components/useCorrectEntry';
import { useFirstFault } from '@/components/useFirstFault';
import { dateOf, logDayOf } from '@/domain/day';
import { shownName } from '@/domain/shownName';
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
function GramsForm({ entry }: { entry: WeighedEntry & { id: number; name: string } }) {
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(gramsForm),
    defaultValues: { grams: String(entry.grams) },
  });
  const { control, formState } = form;
  const day = logDayOf(entry.day, useToday());
  const typed = gramsForm.safeParse({ grams: useWatch({ control, name: 'grams' }) });
  const line = useOverLine(
    () => (typed.success ? correctedGrams(entry, typed.data.grams).calories : undefined),
    day,
    entry.id,
  );
  const { save, cancel } = useCorrectEntry({
    form,
    id: entry.id,
    entryOf: ({ grams }) => correctedGrams(entry, grams),
  });
  return (
    <FormPage
      title="Correct entry"
      onCancel={cancel}
      fault={formFault(formState)}
      line={line ? <OverLine {...line} day={day} /> : undefined}
      action="Save changes"
      onAction={save}
    >
      {/* The bar holds one line, so it says what the form does, and the page names the food whole. */}
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        {shownName(entry.name)}
      </Text>
      <FormField
        control={control}
        name="grams"
        label="Weight (g)"
        keyboardType="decimal-pad"
        autoFocus
      />
    </FormPage>
  );
}

/** The form of an Estimated Entry, given the entry. */
function EstimateForm({ entry }: { entry: EstimatedEntry & { id: number } }) {
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(estimateForm),
    defaultValues: {
      label: entry.label,
      calories: String(entry.calories),
      protein: entry.protein === undefined ? '' : String(entry.protein),
    },
  });
  const { control, formState } = form;
  const day = logDayOf(entry.day, useToday());
  const typed = estimateForm.shape.calories.safeParse(useWatch({ control, name: 'calories' }));
  const line = useOverLine(() => (typed.success ? typed.data : undefined), day, entry.id);
  const { scroll, onLayoutOf, show } = useFirstFault(['label', 'calories', 'protein']);
  const { save, cancel } = useCorrectEntry({
    form,
    id: entry.id,
    entryOf: (estimate) => estimatedEntry(estimate, entry.day),
    onRefused: show,
  });
  return (
    <FormPage
      title="Correct entry"
      onCancel={cancel}
      fault={formFault(formState)}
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
  const router = useRouter();
  const { found, readAgain } = useReading(list);
  if (found === 'unreadable') {
    return (
      <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-ground">
        <FormHeader title="Correct entry" onCancel={() => router.back()} />
        {/* iOS's bar is glass over the sheet, and what stands under it is hidden unless inset for it. */}
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="p-page">
          <Unreadable words="Couldn’t load your entries" onRetry={() => void readAgain()} />
        </ScrollView>
      </SafeAreaView>
    );
  }
  const entry = Array.isArray(found) ? found.find((kept) => String(kept.id) === id) : undefined;
  if (!entry) return null;
  // A link can put another entry on this page, and what was typed is not of it.
  return isEstimated(entry) ? (
    <EstimateForm key={entry.id} entry={entry} />
  ) : (
    <GramsForm key={entry.id} entry={entry} />
  );
}
