import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';

import { grams } from '@/components/figures';
import { FormPage } from '@/components/FormPage';
import { RecipePreview } from '@/components/RecipePreview';
import { ingredientCount } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { useSave } from '@/components/useSave';
import { rawTotal, type Recipe } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useRecipes } from '@/storage/useRecipes';

function FinishForm({ recipe, cooked }: { recipe: Recipe; cooked: number }) {
  const router = useRouter();
  const store = useRecipeStore();
  const form = useForm({ mode: 'onTouched', defaultValues: {} });
  const {
    formState: { errors },
  } = form;
  const save = useSave({
    form,
    write: () => store.weigh(recipe.id, cooked, []),
    failed: 'Could not save the recipe. It is kept as it was.',
    leave: () => router.dismissTo('/foods'),
  });
  return (
    <FormPage
      title="Finish recipe"
      onCancel={() => router.back()}
      fault={errors.root?.message}
      action="Save recipe"
      onAction={save}
    >
      {/* The bar says what the form does; the Recipe is named whole here (DESIGN.md, Forms). */}
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        {shownName(recipe.name)}
      </Text>
      <RecipePreview ingredients={recipe.ingredients} cookedGrams={cooked} />
      <Text className="font-language text-label text-ink-mid">
        {`${ingredientCount(recipe.ingredients.length)} · ${grams(rawTotal(recipe.ingredients).grams)} raw · makes ${grams(cooked)}`}
      </Text>
    </FormPage>
  );
}

/** Finish recipe, step 3 of a Recipe: its figures per 100 g, its counts and its Tags. */
export default function FinishRecipe() {
  const { recipe, cooked } = useLocalSearchParams<{ recipe: string; cooked: string }>();
  const { recipes } = useRecipes();
  const kept = Array.isArray(recipes) ? recipes.find(({ id }) => String(id) === recipe) : undefined;
  // A link can put another Recipe on this page, and what was chosen is not of it.
  return kept ? <FinishForm key={kept.id} recipe={kept} cooked={Number(cooked)} /> : null;
}
