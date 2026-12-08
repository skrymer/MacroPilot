import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { DeletableRow } from '@/components/DeletableRow';
import { grams, kcal, spokenGrams, spokenKcal } from '@/components/figures';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { recipeForm } from '@/components/recipeForm';
import { rawTotalWords, REMOVE_FAILED } from '@/components/recipeWords';
import { Row } from '@/components/Row';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useDelete } from '@/components/useDelete';
import { useDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import { ingredientCalories, isWeighable, rawTotal } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useRecipeStore } from '@/storage/RecipeStoreContext';
import { useKeptRecipe } from '@/storage/useRecipes';

const NOT_KEPT = 'Could not keep the name. What you typed is still here.';

/** Add recipe, step 1 of a Recipe: its name and its Ingredients (CONTEXT.md, *Recipe*). */
export default function AddRecipe() {
  const router = useRouter();
  // Once the Recipe has a name and an Ingredient it is kept, and this page is of it.
  const { recipe } = useLocalSearchParams<{ recipe?: string }>();
  // Kept is what the route says, not what a reading found: one that could not be read is kept still.
  const keptByRoute = recipe !== undefined;
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(recipeForm),
    defaultValues: { name: '' },
  });
  const {
    control,
    formState: { isDirty, errors, isSubmitting },
  } = form;
  const name = useWatch({ control, name: 'name' });
  const { recipes, readAgain, kept } = useKeptRecipe(recipe);
  const store = useRecipeStore();
  // Opened fresh on a kept Recipe, the field takes its name once it is read, while nothing is typed (#393).
  const keptName = kept?.name;
  useEffect(() => {
    if (keptName !== undefined && !form.getFieldState('name').isDirty)
      form.reset({ name: keptName });
  }, [form, keptName]);
  // A kept Recipe loses only a name typed and not yet saved (one unread counts as typed); one with a
  // name and no Ingredient loses itself.
  const changed = keptByRoute ? isDirty && name !== kept?.name : isDirty;
  const letGo = useDiscard(
    changed && !isSubmitting,
    keptByRoute ? 'Discard changes?' : 'Discard this recipe?',
  );
  // A name changed once the Recipe is kept is saved as step 1 is left, not as it is typed (the user's
  // word, 8 December 2026, #391).
  // By the route's id, so a name typed over a Recipe that could not be read is saved too.
  const saveName = async ({ name: said }: { name: string }) => {
    if (keptByRoute && said !== kept?.name) await store.rename(Number(recipe), said);
  };
  // Step 1 left for a page over it: the name saved first. Not `useSave`, whose save that worked is its
  // last: this page stays under the next, to be pressed again.
  const leaveFor = (next: (said: { name: string }) => void) =>
    form.handleSubmit(async (said) => {
      try {
        await saveName(said);
      } catch {
        form.setError('root', { message: NOT_KEPT });
        return;
      }
      // A kept Recipe's name is saved, so nothing on this page is lost: it asks nothing as a later step
      // closes it. One not kept yet still holds its typed name.
      if (keptByRoute) form.reset(said);
      next(said);
    });
  // A Recipe is kept with a name and one Ingredient, so the name is asked for first.
  // Not `push`, which opens a second sheet over the first when it is pressed twice.
  const addIngredient = leaveFor(({ name: said }) =>
    router.navigate({ pathname: '/add-ingredient', params: { name: said, recipe } }),
  );
  // A Recipe not kept yet has nothing to weigh: it opens nothing, and says so.
  // One whose Ingredients were all removed has none either (#393).
  // A kept one not read yet is weighed as step 2 reads it.
  const weighNow =
    keptByRoute && (kept === undefined || isWeighable(kept))
      ? leaveFor(() => router.navigate({ pathname: '/weigh-recipe', params: { recipe } }))
      : () => form.setError('root', { message: 'Add an ingredient first.' });
  const weighLater = useSave({
    form,
    write: saveName,
    failed: NOT_KEPT,
    // Saved: nothing typed is lost, so nothing asks.
    leave: () => {
      letGo();
      router.dismissTo('/foods');
    },
  });
  const lines = kept?.ingredients ?? [];
  const total = rawTotal(lines);
  // A swipe takes an Ingredient off at once, after the question every swipe asks (#393).
  const deletion = useDelete<{ id: number; name: string }>({
    question: ({ name: of }) => ({
      title: 'Remove this ingredient?',
      message: `${shownName(of)} will be taken out of this recipe.`,
    }),
    remove: ({ id }) => store.removeIngredient(Number(recipe), id),
    failed: REMOVE_FAILED,
    onDeleted: readAgain,
  });
  return (
    <FormPage
      title="New recipe"
      onCancel={() => router.back()}
      fault={errors.root?.message}
      line={
        keptByRoute ? (
          <>
            <Text className="text-center font-language text-label text-ink-mid">
              Kept as you go. Weigh it when it’s cooked.
            </Text>
            <Button label="Weigh it later" secondary onPress={weighLater} />
          </>
        ) : undefined
      }
      action="Weigh it now"
      onAction={weighNow}
    >
      <FormField control={control} name="name" label="Recipe name" />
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
            const remove = () => void deletion.begin(food);
            return (
              <View key={food.id}>
                {i > 0 ? <Hairline /> : null}
                <DeletableRow onDelete={remove} fault={deletion.faultOn(food.id)}>
                  <Row
                    name={shownName(food.name)}
                    detail={grams(weight)}
                    figure={kcal(calories)}
                    spoken={`${shownName(food.name)}, ${spokenGrams(weight)}, ${spokenKcal(calories)}`}
                    // Its grams, to change or remove (#393). Not `push`, which opens a second page when
                    // pressed twice.
                    onPress={() =>
                      router.navigate({
                        pathname: '/ingredient-grams',
                        params: { id: food.id, recipe, grams: weight },
                      })
                    }
                    onDelete={remove}
                  />
                </DeletableRow>
              </View>
            );
          })}
        </View>
      )}
      <Button label="Add ingredient" secondary onPress={addIngredient} />
      {lines.length > 0 ? (
        <Text className="font-language text-label text-ink-mid">{rawTotalWords(total)}</Text>
      ) : null}
    </FormPage>
  );
}
