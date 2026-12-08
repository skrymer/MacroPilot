import { useLocalSearchParams, useRouter } from 'expo-router';
import { useController, useForm } from 'react-hook-form';

import { grams } from '@/components/figures';
import { FormPage } from '@/components/FormPage';
import { RecipeHeading } from '@/components/RecipeHeading';
import { RecipePreview } from '@/components/RecipePreview';
import { ingredientCount } from '@/components/recipeWords';
import { TagsField } from '@/components/TagsField';
import { toggled } from '@/components/toggled';
import { Text } from '@/components/Text';
import { useSave } from '@/components/useSave';
import { rawTotal, type Recipe } from '@/domain/recipe';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useRecipes } from '@/storage/useRecipes';
import { useTags } from '@/storage/useTags';

function FinishForm({ recipe, cooked }: { recipe: Recipe; cooked: number }) {
  const router = useRouter();
  const store = useRecipeStore();
  // Every Tag, one no food carries included, as Add food offers them.
  const { tags } = useTags();
  const offered = (Array.isArray(tags) ? tags : []).map(({ name }) => name);
  const form = useForm({ mode: 'onTouched', defaultValues: { chosen: [] as string[] } });
  const {
    control,
    formState: { errors },
  } = form;
  const {
    field: { value: chosen, onChange: choose },
  } = useController({ control, name: 'chosen' });
  const save = useSave({
    form,
    write: ({ chosen: tagged }) => store.weigh(recipe.id, cooked, tagged),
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
      <RecipeHeading name={recipe.name} />
      <RecipePreview ingredients={recipe.ingredients} cookedGrams={cooked} />
      <Text className="font-language text-label text-ink-mid">
        {`${ingredientCount(recipe.ingredients.length)} · ${grams(rawTotal(recipe.ingredients).grams)} raw · makes ${grams(cooked)}`}
      </Text>
      <TagsField
        offered={offered}
        chosen={chosen}
        typed=""
        onType={() => undefined}
        onAdd={() => undefined}
        onToggle={(name) => choose(toggled(chosen, name))}
      />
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
