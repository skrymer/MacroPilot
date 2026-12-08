import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { useWatch } from 'react-hook-form';

import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { NameHeading } from '@/components/NameHeading';
import { gramsForm, useGramsForm } from '@/components/gramsForm';
import { kcal } from '@/components/figures';
import { Text } from '@/components/Text';
import { useFormDiscard } from '@/components/useDiscard';
import { useRecipeParams } from '@/components/useRecipeParams';
import { useSave } from '@/components/useSave';
import type { Food } from '@/domain/food';
import { ingredient, ingredientCalories } from '@/domain/recipe';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useFoods } from '@/storage/useFoods';

/** Ingredient grams: the grams of a chosen Food as it goes into a Recipe, weighed raw. */
export default function IngredientGrams() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { foods } = useFoods();
  const food = Array.isArray(foods) ? foods.find((kept) => String(kept.id) === id) : undefined;
  // A link can put another food on this page, and what was typed is not of it.
  return food ? <GramsForm key={food.id} food={food} /> : null;
}

function GramsForm({ food }: { food: Food }) {
  const router = useRouter();
  const { name, recipe, grams: held } = useRecipeParams();
  // An Ingredient already in the Recipe opens at its grams, to be changed (#393).
  const editing = held !== undefined;
  const store = useRecipeStore();
  const form = useGramsForm(held);
  const {
    control,
    formState: { errors },
  } = form;
  // Every form asks before what was typed is thrown away.
  const letGo = useFormDiscard(form, 'Discard this ingredient?');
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
    failed: `Could not ${editing ? 'save' : 'add'} the ingredient. What you typed is still here.`,
    leave: backToRecipe,
  });
  // Taken off the Recipe at once, as one is put in (ADR 0010, amended), and back to step 1 (#393).
  const remove = async () => {
    try {
      await store.removeIngredient(kept.current!, food.id);
    } catch {
      form.setError('root', {
        message: 'Could not remove the ingredient. It is still in the recipe.',
      });
      return;
    }
    backToRecipe();
  };
  return (
    <FormPage
      title={editing ? 'Edit ingredient' : 'Add ingredient'}
      onCancel={() => router.back()}
      fault={errors.root?.message}
      line={
        editing ? (
          <Button label="Remove from recipe" secondary onPress={() => void remove()} />
        ) : undefined
      }
      action={editing ? 'Save' : 'Add to recipe'}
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
          {`${editing ? 'Comes to' : 'Adds'} ${kcal(adds)}`}
        </Text>
      )}
    </FormPage>
  );
}
