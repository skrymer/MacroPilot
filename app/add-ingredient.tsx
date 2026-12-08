import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { FoodPicker } from '@/components/FoodPicker';
import { isWeighed } from '@/domain/recipe';
import { useRecipes } from '@/storage/useRecipes';

/** Add ingredient: Log's own list of Foods, to choose the next Ingredient of a Recipe. */
export default function AddIngredient() {
  const router = useRouter();
  // The Recipe it is for: its name as typed, and its id once it is kept.
  const { name, recipe } = useLocalSearchParams<{ name?: string; recipe?: string }>();
  // A weighed Recipe is a Food, and never an Ingredient: no Recipe holds another (CONTEXT.md, *Ingredient*).
  const { recipes } = useRecipes();
  const weighed = new Set(
    (Array.isArray(recipes) ? recipes : []).filter(isWeighed).map(({ foodId }) => foodId),
  );
  return (
    <FoodPicker
      title="Add ingredient"
      verb="Add"
      leaveOut={weighed}
      onCancel={() => router.back()}
      afterFilter={
        <Button
          label="Add food"
          secondary
          // A food made from here is left back to this list, to be put in.
          onPress={() => router.navigate({ pathname: '/add-food', params: { then: 'back' } })}
        />
      }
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
