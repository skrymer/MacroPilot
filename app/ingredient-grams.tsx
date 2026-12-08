import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { useWatch } from 'react-hook-form';

import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { NameHeading } from '@/components/NameHeading';
import { gramsForm, useGramsForm } from '@/components/gramsForm';
import { kcal } from '@/components/figures';
import { REMOVE_FAILED } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { useFormDiscard } from '@/components/useDiscard';
import { useRecipeParams } from '@/components/useRecipeParams';
import { useSave, useWrite } from '@/components/useSave';
import type { Food } from '@/domain/food';
import { ingredient, ingredientCalories } from '@/domain/recipe';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useFoods } from '@/storage/useFoods';
import { useKeptRecipe } from '@/storage/useRecipes';

/** Ingredient grams: the grams of a chosen Food as it goes into a Recipe, weighed raw. */
export default function IngredientGrams() {
  const { id, recipe } = useLocalSearchParams<{ id: string; recipe?: string }>();
  const { foods } = useFoods();
  const { kept } = useKeptRecipe(recipe);
  // An Ingredient already in the Recipe is found there too: a Retired Food is offered nowhere else,
  // and the Recipe keeps it (ADR 0018, #394).
  const food =
    (Array.isArray(foods) ? foods.find((offered) => String(offered.id) === id) : undefined) ??
    kept?.ingredients.find((line) => String(line.food.id) === id)?.food;
  // A link can put another food on this page, and what was typed is not of it.
  return food ? <GramsForm key={food.id} food={food} /> : null;
}

/** What the page says as it puts an Ingredient in, and as it changes one already in (#393). */
const ADDING = {
  title: 'Add ingredient',
  action: 'Add to recipe',
  comesTo: 'Adds',
  failed: 'Could not add the ingredient. What you typed is still here.',
  discard: 'Discard this ingredient?',
};
const EDITING = {
  title: 'Edit ingredient',
  action: 'Save',
  comesTo: 'Comes to',
  failed: 'Could not save the ingredient. What you typed is still here.',
  // The Ingredient stays in the Recipe: only the change is lost.
  discard: 'Discard changes?',
};

function GramsForm({ food }: { food: Food }) {
  const router = useRouter();
  const { name, recipe, grams: held } = useRecipeParams();
  // An Ingredient already in a kept Recipe opens at its grams, to be changed (#393).
  const editing = held !== undefined && recipe !== undefined;
  const words = editing ? EDITING : ADDING;
  const store = useRecipeStore();
  const form = useGramsForm(held);
  const {
    control,
    formState: { errors },
  } = form;
  // Every form asks before what was typed is thrown away.
  const letGo = useFormDiscard(form, words.discard);
  const typed = gramsForm.safeParse({ grams: useWatch({ control, name: 'grams' }) });
  const adds = typed.success ? ingredientCalories(ingredient(food, typed.data.grams)) : undefined;
  // The Recipe is kept with its first Ingredient, and an Ingredient after it is put in as it is added.
  const kept = useRef(recipe ? Number(recipe) : undefined);
  // Saved or removed: nothing typed is lost, so nothing asks.
  const backToRecipe = () => {
    letGo();
    router.dismissTo({ pathname: '/add-recipe', params: { recipe: kept.current } });
  };
  const save = useSave({
    form,
    write: async ({ grams }) => {
      if (kept.current === undefined) {
        kept.current = await store.keep(name ?? '', food.id, grams);
      } else {
        await store.addIngredient(kept.current, food.id, grams);
      }
    },
    failed: words.failed,
    leave: backToRecipe,
  });
  // Taken off the Recipe at once, as one is put in (ADR 0010, amended), one at a time, and back to
  // step 1 (#393).
  const removal = useWrite({
    setError: form.setError,
    write: () => store.removeIngredient(Number(recipe), food.id),
    failed: REMOVE_FAILED,
    leave: backToRecipe,
  });
  return (
    <FormPage
      title={words.title}
      onCancel={() => router.back()}
      fault={errors.root?.message}
      line={
        editing ? (
          <Button
            label="Remove from recipe"
            secondary
            onPress={() => void (removal.begin() && removal.run(undefined))}
          />
        ) : undefined
      }
      action={words.action}
      onAction={save}
    >
      <NameHeading name={food.name} />
      <FormField
        control={control}
        name="grams"
        label="Weight (g)"
        keyboardType="decimal-pad"
        autoFocus
      />
      {adds === undefined ? null : (
        <Text className="font-language text-label text-ink-mid">
          {`${words.comesTo} ${kcal(adds)}`}
        </Text>
      )}
    </FormPage>
  );
}
