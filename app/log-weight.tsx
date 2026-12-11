import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { UnreadablePage } from '@/components/UnreadablePage';
import { useFormSave } from '@/components/useSave';
import { useTrimForm } from '@/components/useTrimForm';
import { weightForm } from '@/components/weightForm';
import { newWeighIn, weighInOn } from '@/domain/weighIn';
import { useToday } from '@/lifecycle/useToday';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useWeighIns } from '@/storage/useWeighIns';

/**
 * The form for `day`'s weight, given it if there is one, to be replaced. Opened from History on a
 * day of its own, it goes back there; from Today, to Today.
 */
function WeightForm({ today, day, kg }: { today: string; day?: string; kg?: number }) {
  const reviewing = useReviewingStore();
  const router = useRouter();
  const form = useTrimForm(weightForm, { kg: kg === undefined ? '' : String(kg) });
  const { control, fault } = form;
  const leave = () => (day === undefined ? router.dismissTo('/') : router.back());
  const save = useFormSave({
    form,
    discard: 'Discard this weight?',
    write: async (said) => {
      await reviewing.saveWeighIn(newWeighIn({ day: day ?? today, kg: said.kg }, today), today);
    },
    failed: 'Could not save weight. What you typed is still here.',
    leave,
  });
  return (
    <FormPage
      title="Log weight"
      onCancel={leave}
      fault={fault}
      action="Save weight"
      onAction={save}
    >
      <FormField
        control={control}
        name="kg"
        label="Weight (kg)"
        keyboardType="decimal-pad"
        autoFocus
      />
    </FormPage>
  );
}

export default function LogWeight() {
  const router = useRouter();
  // The day the form was opened on: one left open past midnight is still that day's.
  const [today] = useState(useToday());
  const { day } = useLocalSearchParams<{ day?: string }>();
  const { weighIns, readAgain } = useWeighIns();
  if (weighIns === 'unreadable') {
    return (
      <UnreadablePage
        title="Log weight"
        words="Couldn’t load your weight"
        onCancel={() => router.dismissTo('/')}
        onRetry={() => void readAgain()}
      />
    );
  }
  // Nothing before the first read, which is quick (DESIGN.md, *Asking and telling*).
  if (weighIns === 'unread') return null;
  return (
    <WeightForm key={day} today={today} day={day} kg={weighInOn(weighIns, day ?? today)?.kg} />
  );
}
