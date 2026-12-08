import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { UnreadablePage } from '@/components/UnreadablePage';
import { useDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import { weightForm } from '@/components/weightForm';
import { newWeighIn, weighInOn } from '@/domain/weighIn';
import { useToday } from '@/lifecycle/useToday';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useWeighIns } from '@/storage/useWeighIns';

/** The form, given today's weight if there is one, to be replaced. */
function WeightForm({ today, kg }: { today: string; kg?: number }) {
  const reviewing = useReviewingStore();
  const router = useRouter();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(weightForm),
    defaultValues: { kg: kg === undefined ? '' : String(kg) },
  });
  // Every form asks before what was typed is thrown away; what is being saved is not there to be.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard this weight?');
  const leave = () => router.dismissTo('/');
  const save = useSave({
    form: { handleSubmit, setError },
    write: async (said) => {
      await reviewing.saveWeighIn(newWeighIn({ day: today, kg: said.kg }, today));
    },
    failed: 'Could not save weight. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      leave();
    },
  });
  return (
    <FormPage
      title="Log weight"
      onCancel={leave}
      fault={errors.root?.message}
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
  return <WeightForm today={today} kg={weighInOn(weighIns, today)?.kg} />;
}
