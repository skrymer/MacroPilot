import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';
import { View } from 'react-native';

import { DateField } from '@/components/DateField';
import { detailsForm } from '@/components/detailsForm';
import { FormField } from '@/components/FormField';
import { FormHeader } from '@/components/FormHeader';
import { FormPage } from '@/components/FormPage';
import { SEXES, TRACKING } from '@/components/profileWords';
import { Segments } from '@/components/Segments';
import { useFormDiscard } from '@/components/useDiscard';
import { Unreadable } from '@/components/Unreadable';
import { useSave } from '@/components/useSave';
import { useTrimForm } from '@/components/useTrimForm';
import { yearsBefore } from '@/domain/day';
import { MAX_AGE_YEARS, newProfile, type Profile } from '@/domain/profile';
import { useToday } from '@/lifecycle/useToday';
import { useReviewingStore } from '@/storage/ReviewingStoreContext';
import { useProfile } from '@/storage/useProfile';

/** The form, given the details saved before, to be changed, or none. */
function DetailsForm({ saved }: { saved?: Profile }) {
  const reviewing = useReviewingStore();
  const router = useRouter();
  const today = useToday();
  const form = useTrimForm(
    detailsForm(today),
    // From the top, as the form shows them. Calorie tracking is on unless the user says otherwise.
    saved
      ? {
          sex: saved.sex,
          born: saved.born,
          heightCm: String(saved.heightCm),
          countsCalories: saved.countsCalories,
        }
      : { sex: undefined, born: '', heightCm: '', countsCalories: true },
  );
  const { control, fault, scroll, onLayoutOf, onRefused } = form;
  const letGo = useFormDiscard(form, 'Discard these changes?');
  const leave = () => router.dismissTo('/profile');
  const save = useSave({
    form,
    write: async (said) => {
      await reviewing.saveProfile(newProfile(said, today), today);
    },
    failed: 'Could not save profile. What you gave is still here.',
    leave: () => {
      letGo();
      leave();
    },
    onRefused,
  });
  return (
    <FormPage
      title={saved ? 'Change details' : 'Add your details'}
      onCancel={leave}
      fault={fault}
      action="Save profile"
      onAction={save}
      scroll={scroll}
    >
      <View onLayout={onLayoutOf('sex')}>
        <Controller
          control={control}
          name="sex"
          render={({ field, fieldState }) => (
            <Segments
              label="Sex"
              options={SEXES}
              value={field.value}
              onChange={field.onChange}
              fault={fieldState.error?.message}
            />
          )}
        />
      </View>
      <View onLayout={onLayoutOf('born')}>
        <Controller
          control={control}
          name="born"
          render={({ field, fieldState }) => (
            <DateField
              label="Birth date"
              value={field.value}
              onChange={field.onChange}
              // Where the picker stands before a birth date is chosen.
              starts={yearsBefore(today, 30)}
              earliest={yearsBefore(today, MAX_AGE_YEARS)}
              before={today}
              fault={fieldState.error?.message}
            />
          )}
        />
      </View>
      <View onLayout={onLayoutOf('heightCm')}>
        <FormField
          control={control}
          name="heightCm"
          label="Height (cm)"
          keyboardType="decimal-pad"
        />
      </View>
      <Controller
        control={control}
        name="countsCalories"
        render={({ field }) => (
          <Segments
            label="Calorie tracking"
            options={TRACKING}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
    </FormPage>
  );
}

export default function Details() {
  const router = useRouter();
  const { profile, readAgain } = useProfile();
  if (profile === 'unreadable') {
    return (
      <View className="flex-1 bg-ground p-page">
        <FormHeader title="Your details" onCancel={() => router.dismissTo('/profile')} />
        <Unreadable words="Couldn’t load your profile" onRetry={() => void readAgain()} />
      </View>
    );
  }
  // Nothing before the first read, which is quick (DESIGN.md, *Asking and telling*).
  if (profile === 'unread') return null;
  return <DetailsForm saved={profile[0]} />;
}
