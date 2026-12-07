import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';

import { foodForm } from '@/components/foodForm';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import type { Food } from '@/domain/food';
import { useFoods } from '@/storage/useFoods';

/** The form, given the Food it edits. */
function EditForm({ food }: { food: Food }) {
  const router = useRouter();
  const { control } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(foodForm),
    defaultValues: { name: food.name, protein: '', carbohydrate: '', fat: '', fibre: '', abv: '' },
  });
  return (
    <FormPage
      title="Edit food"
      onCancel={() => router.back()}
      action="Save changes"
      onAction={() => {}}
    >
      <FormField control={control} name="name" label="Name" />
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
