import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { grams, whole } from '@/components/figures';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { useGramsForm } from '@/components/gramsForm';
import { NameHeading } from '@/components/NameHeading';
import { rawTotalWords } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { UnreadablePage } from '@/components/UnreadablePage';
import { useFormDiscard } from '@/components/useDiscard';
import { isWeighed, rawTotal, type Recipe } from '@/domain/recipe';
import { useKeptRecipe } from '@/storage/useRecipes';

function WeighForm({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const form = useGramsForm();
  const { control, setValue, handleSubmit } = form;
  // A weight typed and not handed on asks before it goes, as every form does.
  const letGo = useFormDiscard(form, 'Discard changes?');
  const raw = rawTotal(recipe.ingredients);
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
    </FormPage>
  );
}

/** Weigh it, step 2 of a Recipe: its Cooked weight (CONTEXT.md, *Recipe*, *Cooked weight*). */
export default function WeighRecipe() {
  const { recipe } = useLocalSearchParams<{ recipe: string }>();
  const router = useRouter();
  const { kept, recipes, readAgain } = useKeptRecipe(recipe);
  if (recipes === 'unreadable') {
    return (
      <UnreadablePage
        title="Weigh it"
        words="Couldn’t load your recipes"
        onCancel={() => router.back()}
        onRetry={() => void readAgain()}
      />
    );
  }
  // A link can put another Recipe on this page, and what was typed is not of it.
  // One weighed already is its Food, and is not weighed again.
  return kept && !isWeighed(kept) ? <WeighForm key={kept.id} recipe={kept} /> : null;
}
