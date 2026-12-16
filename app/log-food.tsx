import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useWatch } from 'react-hook-form';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayChoice } from '@/components/DayChoice';
import { FoodsNotice } from '@/components/FoodsNotice';
import { FormField } from '@/components/FormField';
import { FormHeader } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { NameHeading } from '@/components/NameHeading';
import { gramsForm, useGramsForm } from '@/components/gramsForm';
import { OverLine } from '@/components/OverLine';
import { Text } from '@/components/Text';
import { useLogEntry, type Logging } from '@/components/useLogEntry';
import { useOverLine } from '@/components/useOverLine';
import { commonFoodByKey } from '@/domain/commonFood';
import type { LogDay } from '@/domain/day';
import { weighedEntry } from '@/domain/entry';
import { caloriesAt, type Food } from '@/domain/food';
import { useEntryStore } from '@/storage/EntryStoreContext';
import { useFoods } from '@/storage/useFoods';

/** A Food's, or a Common food's, as each is logged. */
function GramsForm({
  food,
  logging,
}: {
  food: Pick<Food, 'name' | 'macros'>;
  logging: Logging<{ grams: number }>;
}) {
  const form = useGramsForm();
  const { control, fault } = form;
  const [day, setDay] = useState<LogDay>('today');
  const { log, leave } = useLogEntry({ form, day, discard: 'Discard this entry?', ...logging });
  const typed = gramsForm.safeParse({ grams: useWatch({ control, name: 'grams' }) });
  const line = useOverLine(
    () => (typed.success ? caloriesAt(food.macros, typed.data.grams) : undefined),
    day,
  );
  return (
    // The bar holds one line, so it says what the form does, and the page names the food whole.
    <FormPage
      title="Log entry"
      onCancel={leave}
      fault={fault}
      line={line ? <OverLine {...line} day={day} /> : undefined}
      action={day === 'tomorrow' ? 'Log for tomorrow' : 'Log entry'}
      onAction={log}
    >
      {/* jscpd:ignore-start: Add ingredient's too; forms/form-page keeps a page's fields where its
          FormPage is, so neither page hands them out. */}
      <NameHeading name={food.name} />
      <FormField
        control={control}
        name="grams"
        label="Weight (g)"
        keyboardType="decimal-pad"
        autoFocus
      />
      {/* jscpd:ignore-end */}
      <DayChoice value={day} onChange={setDay} />
    </FormPage>
  );
}

export default function LogFood() {
  const router = useRouter();
  const { id, common } = useLocalSearchParams<{ id: string; common?: string }>();
  const { foods, readAgain } = useFoods();
  const store = useEntryStore();
  const offered = commonFoodByKey(common);
  // A Common food is made a Food as it is logged.
  if (offered) {
    return (
      <GramsForm
        key={offered.key}
        food={offered}
        logging={{
          logOn: async ({ grams }, on) => {
            const entry = await store.addOfCommonFood(offered, grams, on);
            return { name: entry.name, entry };
          },
        }}
      />
    );
  }
  const food = Array.isArray(foods) ? foods.find((kept) => String(kept.id) === id) : undefined;
  // A link can put another food on this page, and what was typed is not of it.
  if (food) {
    return (
      <GramsForm
        key={food.id}
        food={food}
        logging={{
          entryOn: ({ grams }, on) => ({ name: food.name, entry: weighedEntry(food, grams, on) }),
        }}
      />
    );
  }
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} className="flex-1 bg-ground">
      <FormHeader title="Log entry" onCancel={() => router.dismissTo('/log')} />
      {/* iOS's bar is glass over the sheet, and what stands under it is hidden unless inset for it
          (the user's word, 27 November 2026, recorded on #87). */}
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="px-page">
        {foods === 'unreadable' ? <FoodsNotice foods={foods} readAgain={readAgain} /> : null}
        {Array.isArray(foods) ? (
          <Text className="font-language text-body text-ink">This food is not in your foods</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
