import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { grams } from '@/components/figures';
import { foodForm, foodOf, formOfFood } from '@/components/foodForm';
import { formFault } from '@/components/formFault';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { Text } from '@/components/Text';
import { useFirstFault } from '@/components/useFirstFault';
import { useSave } from '@/components/useSave';
import type { Food } from '@/domain/food';
import { useFoodStore } from '@/storage/FoodStoreContext';
import { useFoods } from '@/storage/useFoods';

const FIELDS = [
  ['name', 'Name'],
  ['protein', `Protein per ${grams(100)}`],
  ['carbohydrate', `Carbohydrate per ${grams(100)}`],
  ['fat', `Fat per ${grams(100)}`],
  ['fibre', `Fibre per ${grams(100)}, optional`],
  ['abv', 'Alcohol % volume, optional'],
] as const;

/** The form, given the Food it edits. */
function EditForm({ food }: { food: Food }) {
  const router = useRouter();
  const store = useFoodStore();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitted, dirtyFields },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(foodForm),
    defaultValues: formOfFood(food),
  });
  const save = useSave({
    form: { handleSubmit, setError },
    write: (said) => store.update(food.id, foodOf(said)),
    failed: 'Could not save food. What you typed is still here.',
    leave: () => router.back(),
  });
  return (
    <FormPage
      title="Edit food"
      onCancel={() => router.back()}
      fault={formFault({ errors, isSubmitted })}
      line={
        dirtyFields.protein ||
        dirtyFields.carbohydrate ||
        dirtyFields.fat ||
        dirtyFields.fibre ||
        dirtyFields.abv ? (
          <Text className="font-language text-label text-ink-mid">
            Food you’ve already logged keeps the figures it was logged with.
          </Text>
        ) : undefined
      }
      action="Save changes"
      onAction={save}
    >
      {food.barcode ? (
        <Text className="font-language text-label text-ink-mid">{`Barcode ${food.barcode}`}</Text>
      ) : null}
      {FIELDS.map(([name, label]) => (
        <FormField
          key={name}
          control={control}
          name={name}
          label={label}
          keyboardType={name === 'name' ? undefined : 'decimal-pad'}
        />
      ))}
    </FormPage>
  );
}

/** Edit food, presented as every form is, from a Food's row on Foods (DESIGN.md, *Lists and rows*). */
export default function EditFood() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { foods } = useFoods();
  const food = Array.isArray(foods) ? foods.find((f) => String(f.id) === id) : undefined;
  return food ? <EditForm food={food} /> : null;
}
