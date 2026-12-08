import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { grams, whole } from '@/components/figures';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { useGramsForm } from '@/components/gramsForm';
import { NameHeading } from '@/components/NameHeading';
import { RecipeStep } from '@/components/RecipeStep';
import { rawTotalWords, sameAsLastTimeWords } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { useFormDiscard } from '@/components/useDiscard';
import { lastCookedWeight, rawTotal, type Recipe } from '@/domain/recipe';

function WeighForm({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const form = useGramsForm();
  const { control, setValue, handleSubmit } = form;
  // A weight typed and not handed on asks before it goes, as every form does.
  const letGo = useFormDiscard(form, 'Discard changes?');
  const raw = rawTotal(recipe.ingredients);
  const last = lastCookedWeight(recipe);
  return (
    <FormPage
      title="Weigh it"
      onCancel={() => router.back()}
      action="Next"
      onAction={handleSubmit(({ grams: cooked }) => {
        // Handed on to step 3, whose save closes this page too, so nothing asks.
        letGo();
        // Not `push`, which opens a second page over the first when it is pressed twice.
        router.navigate({ pathname: '/finish-recipe', params: { recipe: recipe.id, cooked } });
      })}
    >
      <NameHeading name={recipe.name} />
      <Text className="font-language text-label text-ink-mid">{rawTotalWords(raw)}</Text>
      <FormField
        control={control}
        name="grams"
        label="Cooked weight (g)"
        keyboardType="decimal-pad"
      />
      <Text className="font-language text-label text-ink-mid">
        Weigh the finished dish without its pot.
      </Text>
      {/* Filled only when asked: nothing is filled unasked (#392). */}
      <Button
        label={`Nothing cooked off: ${grams(raw.grams)}`}
        secondary
        onPress={() => setValue('grams', String(whole(raw.grams)), { shouldDirty: true })}
      />
      {/* Weighed before, its last Cooked weight is offered, never filled: a new pot is weighed (#394). */}
      {last === undefined ? null : (
        <Button
          label={sameAsLastTimeWords(last)}
          secondary
          // The whole figure it says, as Nothing cooked off fills (#392).
          onPress={() => setValue('grams', String(whole(last)), { shouldDirty: true })}
        />
      )}
    </FormPage>
  );
}

/** Weigh it, step 2 of a Recipe: its Cooked weight (CONTEXT.md, *Recipe*, *Cooked weight*). */
export default function WeighRecipe() {
  const { recipe } = useLocalSearchParams<{ recipe: string }>();
  return (
    <RecipeStep id={recipe} title="Weigh it">
      {/* A link can put another Recipe on this page, and what was typed is not of it. */}
      {(kept) => <WeighForm key={kept.id} recipe={kept} />}
    </RecipeStep>
  );
}
