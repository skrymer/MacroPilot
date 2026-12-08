import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { gramsForm } from '@/components/gramsForm';
import { kcal } from '@/components/figures';
import { Text } from '@/components/Text';
import { useDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import type { Food } from '@/domain/food';
import { ingredient, ingredientCalories } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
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
  // The Recipe it is for: its name as typed, and its id once it is kept.
  const { name, recipe } = useLocalSearchParams<{ name?: string; recipe?: string }>();
  const store = useRecipeStore();
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(gramsForm),
    defaultValues: { grams: '' },
  });
  const {
    control,
    formState: { errors, isDirty, isSubmitting },
  } = form;
  // Every form asks before what was typed is thrown away; what is being saved is not there to be.
  const letGo = useDiscard(isDirty && !isSubmitting, 'Discard this ingredient?');
  const typed = gramsForm.safeParse({ grams: useWatch({ control, name: 'grams' }) });
  const adds = typed.success ? ingredientCalories(ingredient(food, typed.data.grams)) : undefined;
  // The Recipe is kept with its first Ingredient, and an Ingredient after it is put in as it is added.
  const kept = useRef(recipe ? Number(recipe) : undefined);
  const save = useSave({
    form,
    write: async ({ grams }) => {
      if (kept.current === undefined) {
        kept.current = await store.keep(name ?? '', food.id, grams);
      } else {
        await store.addIngredient(kept.current, food.id, grams);
      }
    },
    failed: 'Could not add the ingredient. What you typed is still here.',
    // Saved: what was typed is kept, so nothing asks.
    leave: () => {
      letGo();
      router.dismissTo({ pathname: '/add-recipe', params: { recipe: kept.current } });
    },
  });
  return (
    <FormPage
      title="Add ingredient"
      onCancel={() => router.back()}
      fault={errors.root?.message}
      action="Add to recipe"
      onAction={save}
    >
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        {shownName(food.name)}
      </Text>
      <FormField
        control={control}
        name="grams"
        label="Weight (g)"
        keyboardType="decimal-pad"
        autoFocus
      />
      {adds === undefined ? null : (
        <Text className="font-language text-label text-ink-mid">{`Adds ${kcal(adds)}`}</Text>
      )}
    </FormPage>
  );
}
