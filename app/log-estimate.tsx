import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { DayChoice } from '@/components/DayChoice';
import { estimateForm } from '@/components/estimateForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { OverLine } from '@/components/OverLine';
import { useFirstFault } from '@/components/useFirstFault';
import { useDiscard } from '@/components/useDiscard';
import { useLogEntry } from '@/components/useLogEntry';
import { useOverLine } from '@/components/useOverLine';
import type { LogDay } from '@/domain/day';
import { estimatedEntry } from '@/domain/entry';

export default function LogEstimate() {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted, isDirty, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(estimateForm),
    defaultValues: { label: '', calories: '', protein: '' },
  });
  // Every form asks before what was typed is thrown away; what is being saved is not there to be.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard this estimate?');
  const { scroll, onLayoutOf, show } = useFirstFault(['label', 'calories', 'protein']);
  const [day, setDay] = useState<LogDay>('today');
  const { log, leave } = useLogEntry({
    form: { handleSubmit, setError },
    day,
    entryOn: (estimate, day) => ({ name: estimate.label, entry: estimatedEntry(estimate, day) }),
    letGo,
    onRefused: show,
  });
  const typed = estimateForm.shape.calories.safeParse(useWatch({ control, name: 'calories' }));
  const line = useOverLine(() => (typed.success ? typed.data : undefined), day);
  return (
    <FormPage
      title="Log an estimate"
      onCancel={leave}
      fault={formFault({ errors, isSubmitted })}
      line={line ? <OverLine {...line} day={day} /> : undefined}
      action={day === 'tomorrow' ? 'Log estimate for tomorrow' : 'Log estimated entry'}
      onAction={log}
      scroll={scroll}
    >
      <View onLayout={onLayoutOf('label')}>
        <FormField
          control={control}
          name="label"
          label="Label"
          placeholder="e.g. Lunch at restaurant"
        />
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
      <DayChoice value={day} onChange={setDay} />
    </FormPage>
  );
}
