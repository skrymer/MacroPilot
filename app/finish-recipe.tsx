import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';

import { FormPage } from '@/components/FormPage';
import { FormTags } from '@/components/FormTags';
import { gramsForm } from '@/components/gramsForm';
import { NameHeading } from '@/components/NameHeading';
import { RecipePreview } from '@/components/RecipePreview';
import { recipeCounts } from '@/components/recipeWords';
import { NO_TAGS } from '@/components/tagFields';
import { Text } from '@/components/Text';
import { UnreadablePage } from '@/components/UnreadablePage';
import { useFormDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import { isWeighed, rawTotal, type Recipe } from '@/domain/recipe';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useKeptRecipe } from '@/storage/useRecipes';

function FinishForm({ recipe, cooked }: { recipe: Recipe; cooked: number }) {
  const router = useRouter();
  const store = useRecipeStore();
  // The Recipe's Food's Tags, chosen and new, as Add food holds a food's.
  const form = useForm({
    mode: 'onTouched',
    defaultValues: NO_TAGS,
  });
  const {
    control,
    formState: { errors },
  } = form;
  // Tags chosen and not saved ask before they go.
  const letGo = useFormDiscard(form, 'Discard changes?');
  const save = useSave({
    form,
    write: ({ chosen }) => store.weigh(recipe.id, cooked, chosen),
    failed: 'Could not save the recipe. It is kept as it was.',
    // Saved: nothing chosen is lost, so nothing asks.
    leave: () => {
      letGo();
      router.dismissTo('/foods');
    },
  });
  return (
    <FormPage
      title="Finish recipe"
      onCancel={() => router.back()}
      fault={errors.root?.message}
      action="Save recipe"
      onAction={save}
    >
      <NameHeading name={recipe.name} />
      <RecipePreview ingredients={recipe.ingredients} cookedGrams={cooked} />
      <Text className="font-language text-label text-ink-mid">
        {recipeCounts(recipe.ingredients.length, rawTotal(recipe.ingredients).grams, cooked)}
      </Text>
      <FormTags control={control} />
    </FormPage>
  );
}

/** Finish recipe, step 3 of a Recipe: its figures per 100 g, its counts and its Tags. */
export default function FinishRecipe() {
  const { recipe, cooked } = useLocalSearchParams<{ recipe: string; cooked: string }>();
  const router = useRouter();
  const { kept, recipes, readAgain } = useKeptRecipe(recipe);
  if (recipes === 'unreadable') {
    return (
      <UnreadablePage
        title="Finish recipe"
        words="Couldn’t load your recipes"
        onCancel={() => router.back()}
        onRetry={() => void readAgain()}
      />
    );
  }
  // A link can give any Cooked weight, so it is taken as step 2 takes one typed.
  const weight = gramsForm.safeParse({ grams: cooked });
  // A link can put another Recipe on this page, and what was chosen is not of it.
  // One weighed already is its Food, and is not weighed again.
  return kept && !isWeighed(kept) && weight.success ? (
    <FinishForm key={kept.id} recipe={kept} cooked={weight.data.grams} />
  ) : null;
}
