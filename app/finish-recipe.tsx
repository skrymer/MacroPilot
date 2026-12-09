import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormPage } from '@/components/FormPage';
import { FormTags } from '@/components/FormTags';
import { gramsForm } from '@/components/gramsForm';
import { NameHeading } from '@/components/NameHeading';
import { RecipePreview } from '@/components/RecipePreview';
import { RecipeStep } from '@/components/RecipeStep';
import { recipeCounts } from '@/components/recipeWords';
import { tagFields, tagFieldsOf } from '@/components/tagFields';
import { Text } from '@/components/Text';
import { useFormDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import { useTrimForm } from '@/components/useTrimForm';
import { rawTotal, type Recipe } from '@/domain/recipe';
import type { Tag } from '@/domain/tag';
import { useRecipeStore } from '@/storage/RecipeStoreContext';

function FinishForm({
  recipe,
  cooked,
  tags,
}: {
  recipe: Recipe;
  cooked: number;
  tags: readonly Tag[] | undefined;
}) {
  const router = useRouter();
  const store = useRecipeStore();
  // The Recipe's Food's Tags, chosen and new, as Add food holds a food's, judged by the domain as they
  // are added (ADR 0009). Weighed before, its Food's Tags stay chosen, so weighing again keeps them
  // (#394). Its one field typed in is the New tag's, whose fault stands beside it.
  const form = useTrimForm(tagFields, tagFieldsOf(tags), ['newTag']);
  const { control, fault } = form;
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
      fault={fault}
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
  // A link can give any Cooked weight, so it is taken as step 2 takes one typed.
  const weight = gramsForm.safeParse({ grams: cooked });
  return (
    <RecipeStep id={recipe} title="Finish recipe">
      {/* A link can put another Recipe on this page, and what was chosen is not of it. */}
      {(kept) =>
        weight.success ? (
          <FinishForm
            key={kept.id}
            recipe={kept}
            cooked={weight.data.grams}
            // Read with the Recipe, so they are there as the form opens, its Food offered or not.
            tags={kept.tags}
          />
        ) : null
      }
    </RecipeStep>
  );
}
