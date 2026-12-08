import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { grams, kcal, spokenGrams, spokenKcal } from '@/components/figures';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { recipeForm } from '@/components/recipeForm';
import { Row } from '@/components/Row';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useDiscard } from '@/components/useDiscard';
import { isFoodName } from '@/domain/food';
import { ingredientCalories, rawTotal } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useRecipes } from '@/storage/useRecipes';

/** Add recipe, step 1 of a Recipe: its name and its Ingredients (CONTEXT.md, *Recipe*). */
export default function AddRecipe() {
  const router = useRouter();
  // Once the Recipe has a name and an Ingredient it is kept, and this page is of it.
  const { recipe } = useLocalSearchParams<{ recipe?: string }>();
  // Kept is what the route says, not what a reading found: one that could not be read is kept still.
  const keptByRoute = recipe !== undefined;
  const {
    control,
    trigger,
    setError,
    clearErrors,
    formState: { isDirty, errors },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(recipeForm),
    defaultValues: { name: '' },
  });
  const name = useWatch({ control, name: 'name' });
  const { recipes, readAgain } = useRecipes();
  const kept = Array.isArray(recipes) ? recipes.find(({ id }) => String(id) === recipe) : undefined;
  // Kept as it goes: a name changed once the Recipe is kept is kept too, as soon as it is a name.
  const store = useRecipeStore();
  // The name last written, not the one last read: a reading is not taken again after a rename.
  const written = useRef<string>(undefined);
  useEffect(() => {
    if (!kept || !isFoodName(name) || name === (written.current ?? kept.name)) return;
    written.current = name;
    // The page's fault, where every form keeps it.
    store.rename(kept.id, name).then(
      () => clearErrors('root'),
      () => {
        // Not written, so the next keystroke tries again.
        written.current = undefined;
        setError('root', { message: 'Could not keep the name. What you typed is still here.' });
      },
    );
  }, [kept, name, store, setError, clearErrors]);
  // A Recipe that is kept is not lost by leaving; one with a name typed and no Ingredient is.
  useDiscard(isDirty && !keptByRoute, 'Discard this recipe?');
  const lines = kept?.ingredients ?? [];
  const total = rawTotal(lines);
  return (
    <FormPage
      title="New recipe"
      onCancel={() => router.back()}
      fault={errors.root?.message}
      line={
        kept ? (
          <>
            <Text className="text-center font-language text-label text-ink-mid">
              Kept as you go. Weigh it when it’s cooked.
            </Text>
            <Button label="Weigh it later" secondary onPress={() => router.dismissTo('/foods')} />
          </>
        ) : undefined
      }
      action="Weigh it now"
      onAction={() => undefined}
    >
      <FormField control={control} name="name" label="Name" />
      <Text className="font-language-bold text-body text-ink">Ingredients</Text>
      {/* Only a Recipe kept has anything to load. */}
      {keptByRoute && recipes === 'unreadable' ? (
        <Unreadable words="Couldn’t load your recipe" onRetry={() => void readAgain()} />
      ) : lines.length === 0 ? (
        <Text className="font-language text-label text-ink-mid">
          Add each food as it goes in, weighed raw.
        </Text>
      ) : (
        <View className="overflow-hidden rounded-card bg-surface-lift">
          {lines.map(({ food, grams: weight }, i) => {
            const calories = ingredientCalories({ food, grams: weight });
            return (
              <View key={food.id}>
                {i > 0 ? <Hairline /> : null}
                <Row
                  name={shownName(food.name)}
                  detail={grams(weight)}
                  figure={kcal(calories)}
                  spoken={`${shownName(food.name)}, ${spokenGrams(weight)}, ${spokenKcal(calories)}`}
                />
              </View>
            );
          })}
        </View>
      )}
      {/* Not `push`, which opens a second sheet over the first when it is pressed twice. */}
      <Button
        label="Add ingredient"
        secondary
        onPress={async () => {
          // A Recipe is kept with a name and one Ingredient, so the name is asked for first.
          if (await trigger('name')) {
            router.navigate({ pathname: '/add-ingredient', params: { name, recipe } });
          }
        }}
      />
      {lines.length > 0 ? (
        <Text className="font-language text-label text-ink-mid">
          {`Raw total ${grams(total.grams)} · ${kcal(total.calories)}`}
        </Text>
      ) : null}
    </FormPage>
  );
}
