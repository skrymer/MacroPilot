import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormPage } from '@/components/FormPage';
import { IngredientCard } from '@/components/IngredientCard';
import { IngredientRow } from '@/components/IngredientRow';
import { NameHeading } from '@/components/NameHeading';
import { RecipePreview } from '@/components/RecipePreview';
import { RecipeStep } from '@/components/RecipeStep';
import { madeWords } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { isWeighed, rawTotal, type Recipe } from '@/domain/recipe';

function WeighedRecipe({ recipe }: { recipe: Recipe & { cookedGrams: number } }) {
  const router = useRouter();
  return (
    <FormPage
      title="Recipe"
      onCancel={() => router.back()}
      action="Edit"
      // In its place: once its grams change it is Not weighed yet, and this page has nothing to show, so
      // Edit's way back is to Foods (#394).
      onAction={() =>
        router.replace({ pathname: '/add-recipe', params: { recipe: String(recipe.id) } })
      }
    >
      <NameHeading name={recipe.name} />
      <RecipePreview ingredients={recipe.ingredients} cookedGrams={recipe.cookedGrams} />
      <Text className="font-language-bold text-body text-ink">Ingredients</Text>
      <IngredientCard
        lines={recipe.ingredients}
        row={(line) => <IngredientRow ingredient={line} />}
      />
      <Text className="font-language text-label text-ink-mid">
        {madeWords(rawTotal(recipe.ingredients).grams, recipe.cookedGrams)}
      </Text>
    </FormPage>
  );
}

/** A weighed Recipe's page: its figures per 100 g, its Ingredients and its weights, and Edit (#394). */
export default function RecipePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    // Read as its steps read it, saying so with Retry when it cannot be.
    <RecipeStep id={id} title="Recipe">
      {/* Only a weighed Recipe has figures per 100 g and a weight it makes. */}
      {(kept) => (isWeighed(kept) ? <WeighedRecipe recipe={kept} /> : null)}
    </RecipeStep>
  );
}
