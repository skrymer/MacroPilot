import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/Button';
import { grams } from '@/components/figures';
import { FormField } from '@/components/FormField';
import { FormPage } from '@/components/FormPage';
import { gramsForm } from '@/components/gramsForm';
import { rawTotalWords } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { rawTotal, type Recipe } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useRecipes } from '@/storage/useRecipes';

function WeighForm({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const { control, setValue, handleSubmit } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(gramsForm),
    defaultValues: { grams: '' },
  });
  const raw = rawTotal(recipe.ingredients);
  return (
    <FormPage
      title="Weigh it"
      onCancel={() => router.back()}
      action="Next"
      onAction={handleSubmit(({ grams: cooked }) =>
        // Not `push`, which opens a second page over the first when it is pressed twice.
        router.navigate({ pathname: '/finish-recipe', params: { recipe: recipe.id, cooked } }),
      )}
    >
      {/* The bar says what the form does; the Recipe is named whole here (DESIGN.md, Forms). */}
      <Text accessibilityRole="header" className="font-language-bold text-title text-ink">
        {shownName(recipe.name)}
      </Text>
      <Text className="font-language text-label text-ink-mid">
        {rawTotalWords(rawTotal(recipe.ingredients))}
      </Text>
      <FormField
        control={control}
        name="grams"
        label="Cooked weight (g)"
        keyboardType="decimal-pad"
      />
      {/* Filled only when asked: nothing is filled unasked (#392). */}
      <Button
        label={`Nothing cooked off: ${grams(raw.grams)}`}
        secondary
        onPress={() => setValue('grams', String(raw.grams), { shouldDirty: true })}
      />
    </FormPage>
  );
}

/** Weigh it, step 2 of a Recipe: its Cooked weight (CONTEXT.md, *Recipe*, *Cooked weight*). */
export default function WeighRecipe() {
  const { recipe } = useLocalSearchParams<{ recipe: string }>();
  const { recipes } = useRecipes();
  const kept = Array.isArray(recipes) ? recipes.find(({ id }) => String(id) === recipe) : undefined;
  // A link can put another Recipe on this page, and what was typed is not of it.
  return kept ? <WeighForm key={kept.id} recipe={kept} /> : null;
}
