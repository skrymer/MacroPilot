import { useLocalSearchParams, useRouter } from 'expo-router';

import { FoodPicker } from '@/components/FoodPicker';

/** Add ingredient: Log's own list of Foods, to choose the next Ingredient of a Recipe. */
export default function AddIngredient() {
  const router = useRouter();
  // The Recipe it is for: its name as typed, and its id once it is kept.
  const { name, recipe } = useLocalSearchParams<{ name?: string; recipe?: string }>();
  return (
    <FoodPicker
      title="Add ingredient"
      verb="Add"
      onCancel={() => router.back()}
      // Not `push`, which opens a second form over the first when it is pressed twice.
      onPick={(id) =>
        router.navigate({
          pathname: '/ingredient-grams',
          params: { id, ...(name && { name }), ...(recipe && { recipe }) },
        })
      }
    />
  );
}
