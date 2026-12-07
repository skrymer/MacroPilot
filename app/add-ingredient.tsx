import { useRouter } from 'expo-router';

import { FoodPicker } from '@/components/FoodPicker';

/** Add ingredient: Log's own list of Foods, to choose the next Ingredient of a Recipe. */
export default function AddIngredient() {
  const router = useRouter();
  return (
    <FoodPicker
      title="Add ingredient"
      verb="Add"
      onCancel={() => router.back()}
      onPick={() => undefined}
    />
  );
}
