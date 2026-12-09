import { useState } from 'react';
import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { DayChoice } from '@/components/DayChoice';
import { estimateForm } from '@/components/estimateForm';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { OverLine } from '@/components/OverLine';
import { useFormDiscard } from '@/components/useDiscard';
import { useLogEntry } from '@/components/useLogEntry';
import { useOverLine } from '@/components/useOverLine';
import { useTrimForm } from '@/components/useTrimForm';
import type { LogDay } from '@/domain/day';
import { estimatedEntry } from '@/domain/entry';

export default function LogEstimate() {
  const form = useTrimForm(estimateForm, { label: '', calories: '', protein: '' });
  const { control, fault, scroll, onLayoutOf, onRefused } = form;
  const letGo = useFormDiscard(form, 'Discard this estimate?');
  const [day, setDay] = useState<LogDay>('today');
  const { log, leave } = useLogEntry({
    form,
    day,
    entryOn: (estimate, day) => ({ name: estimate.label, entry: estimatedEntry(estimate, day) }),
    letGo,
    onRefused,
  });
  const typed = estimateForm.shape.calories.safeParse(useWatch({ control, name: 'calories' }));
  const line = useOverLine(() => (typed.success ? typed.data : undefined), day);
  return (
    <FormPage
      title="Log an estimate"
      onCancel={leave}
      fault={fault}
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
