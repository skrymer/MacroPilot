import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { Text } from '@/components/Text';

/** Add recipe, step 1 of a Recipe: its name and its Ingredients (CONTEXT.md, *Recipe*). */
export default function AddRecipe() {
  const router = useRouter();
  const { control } = useForm({ mode: 'onTouched', defaultValues: { name: '' } });
  return (
    <FormPage
      title="New recipe"
      onCancel={() => router.back()}
      action="Weigh it now"
      onAction={() => undefined}
    >
      <FormField control={control} name="name" label="Name" />
      <Text className="font-language-bold text-body text-ink">Ingredients</Text>
      <Text className="font-language text-label text-ink-mid">
        Add each food as it goes in, weighed raw.
      </Text>
      {/* Not `push`, which opens a second sheet over the first when it is pressed twice. */}
      <Button label="Add ingredient" secondary onPress={() => router.navigate('/add-ingredient')} />
    </FormPage>
  );
}
