import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';

import { Button } from '@/components/Button';
import { DeletableRow } from '@/components/DeletableRow';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { IngredientCard } from '@/components/IngredientCard';
import { IngredientRow } from '@/components/IngredientRow';
import { recipeForm } from '@/components/recipeForm';
import { rawTotalWords, REMOVE_FAILED } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { Unreadable } from '@/components/Unreadable';
import { useDelete } from '@/components/useDelete';
import { useDiscard } from '@/components/useDiscard';
import { useSave } from '@/components/useSave';
import { useTrimForm } from '@/components/useTrimForm';
import { isWeighable, rawTotal, recipeStage } from '@/domain/recipe';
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
  const form = useTrimForm(recipeForm, { name: '' });
  const {
    control,
    fault,
    reset,
    getFieldState,
    formState: { isDirty, isSubmitting },
  } = form;
  const name = useWatch({ control, name: 'name' });
  const { recipes, readAgain, kept } = useKeptRecipe(recipe);
  const store = useRecipeStore();
  // Opened fresh on a kept Recipe, the field takes its name once it is read, while nothing is typed (#393).
  // By the form's own functions, which last: what the hook gives back is new each render.
  const keptName = kept?.name;
  useEffect(() => {
    if (keptName !== undefined && !getFieldState('name').isDirty) reset({ name: keptName });
  }, [reset, getFieldState, keptName]);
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
  // Step 2, by Weigh it now and by Weigh it again alike.
  const toWeighing = leaveFor(() =>
    router.navigate({ pathname: '/weigh-recipe', params: { recipe } }),
  );
  // A Recipe not kept yet has nothing to weigh: it opens nothing, and says so.
  // One whose Ingredients were all removed has none either (#393).
  // A kept one not read yet is weighed as step 2 reads it.
  const weighNow =
    keptByRoute && (kept === undefined || isWeighable(kept))
      ? toWeighing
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
  // Each stage ends step 1 its own way (#394); one not read yet is new until it is.
  const stage = kept ? recipeStage(kept) : 'new';
  // Weighed and its grams as they were, it is saved as it stands, as Weigh it later saves it, or weighed
  // again; otherwise, once kept, weighed later or now.
  const ending =
    stage === 'weighed'
      ? {
          line: <Button label="Weigh it again" secondary onPress={toWeighing} />,
          action: 'Save changes',
          onAction: weighLater,
        }
      : {
          line: keptByRoute ? (
            <>
              <Text className="text-center font-language text-label text-ink-mid">
                {stage === 'changed'
                  ? 'Its grams changed, so weigh the dish again.'
                  : 'Kept as you go. Weigh it when it’s cooked.'}
              </Text>
              <Button label="Weigh it later" secondary onPress={weighLater} />
            </>
          ) : undefined,
          action: 'Weigh it now',
          onAction: weighNow,
        };
  return (
    <FormPage
      title={stage === 'new' ? 'New recipe' : 'Edit recipe'}
      onCancel={() => router.back()}
      fault={fault}
      {...ending}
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
        <IngredientCard
          lines={lines}
          row={(line) => {
            const { food, grams: weight } = line;
            return (
              <DeletableRow
                onDelete={() => void deletion.begin(food)}
                fault={deletion.faultOn(food.id)}
                // Its grams, to change or remove (#393). Not `push`, which opens a second page when
                // pressed twice.
                onPress={() =>
                  router.navigate({
                    pathname: '/ingredient-grams',
                    params: { id: food.id, recipe, grams: weight },
                  })
                }
              >
                {(press, remove) => (
                  <IngredientRow ingredient={line} onPress={press} onDelete={remove} />
                )}
              </DeletableRow>
            );
          }}
        />
      )}
      <Button label="Add ingredient" secondary onPress={addIngredient} />
      {lines.length > 0 ? (
        <Text className="font-language text-label text-ink-mid">{rawTotalWords(total)}</Text>
      ) : null}
    </FormPage>
  );
}
