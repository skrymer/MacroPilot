import { useLocalSearchParams, useRouter } from 'expo-router';

import { grams } from '@/components/figures';
import { FormPage } from '@/components/FormPage';
import { RecipePreview } from '@/components/RecipePreview';
import { ingredientCount } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { rawTotal } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useRecipes } from '@/storage/useRecipes';

/** Finish recipe, step 3 of a Recipe: its figures per 100 g, its counts and its Tags. */
export default function FinishRecipe() {
  const router = useRouter();
  const { recipe, cooked } = useLocalSearchParams<{ recipe: string; cooked: string }>();
  const { recipes } = useRecipes();
  const kept = Array.isArray(recipes) ? recipes.find(({ id }) => String(id) === recipe) : undefined;
  if (!kept) return null;
  return (
    <FormPage
      title="Finish recipe"
      onCancel={() => router.back()}
      action="Save recipe"
      onAction={() => undefined}
    >
      {/* The bar says what the form does; the Recipe is named whole here (DESIGN.md, Forms). */}
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        {shownName(kept.name)}
      </Text>
      <RecipePreview ingredients={kept.ingredients} cookedGrams={Number(cooked)} />
      <Text className="font-language text-label text-ink-mid">
        {`${ingredientCount(kept.ingredients.length)} · ${grams(rawTotal(kept.ingredients).grams)} raw · makes ${grams(Number(cooked))}`}
      </Text>
    </FormPage>
  );
}
