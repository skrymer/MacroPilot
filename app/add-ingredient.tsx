import { useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { FoodPicker } from '@/components/FoodPicker';
import { useRecipeParams } from '@/components/useRecipeParams';
import { weighedFoodIds } from '@/domain/recipe';
import { useRecipes } from '@/storage/useRecipes';

/** Add ingredient: Log's own list of Foods, to choose the next Ingredient of a Recipe. */
export default function AddIngredient() {
  const router = useRouter();
  const { name, recipe } = useRecipeParams();
  // A weighed Recipe is a Food, and never an Ingredient: no Recipe holds another (CONTEXT.md, *Ingredient*).
  const { recipes } = useRecipes();
  const weighed = weighedFoodIds(Array.isArray(recipes) ? recipes : []);
  return (
    <FoodPicker
      title="Add ingredient"
      verb="Add"
      leaveOut={weighed}
      onPickCommon={(common) =>
        router.navigate({
          pathname: '/ingredient-grams',
          params: { common, ...(name && { name }), ...(recipe && { recipe }) },
        })
      }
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
