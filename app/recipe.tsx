import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormPage } from '@/components/FormPage';
import { IngredientCard } from '@/components/IngredientCard';
import { IngredientRow } from '@/components/IngredientRow';
import { NameHeading } from '@/components/NameHeading';
import { RecipePreview } from '@/components/RecipePreview';
import { madeWords } from '@/components/recipeWords';
import { Text } from '@/components/Text';
import { UnreadablePage } from '@/components/UnreadablePage';
import { isWeighed, rawTotal } from '@/domain/recipe';
import { useKeptRecipe } from '@/storage/useRecipes';

/** A weighed Recipe's page: its figures per 100 g, its Ingredients and its weights, and Edit (#394). */
export default function RecipePage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kept, recipes, readAgain } = useKeptRecipe(id);
  // The words its steps say for the same fault, with the page's bar and its X.
  if (recipes === 'unreadable') {
    return (
      <UnreadablePage
        title="Recipe"
        words="Couldn’t load your recipe"
        onCancel={() => router.back()}
        onRetry={() => void readAgain()}
      />
    );
  }
  // Only a weighed Recipe has figures per 100 g and a weight it makes.
  if (!kept || !isWeighed(kept)) return null;
  return (
    <FormPage
      title="Recipe"
      onCancel={() => router.back()}
      action="Edit"
      // In its place: once its grams change it is Not weighed yet, and this page has nothing to show, so
      // Edit's way back is to Foods (#394).
      onAction={() => router.replace({ pathname: '/add-recipe', params: { recipe: id } })}
    >
      <NameHeading name={kept.name} />
      <RecipePreview ingredients={kept.ingredients} cookedGrams={kept.cookedGrams} />
      <Text className="font-language-bold text-body text-ink">Ingredients</Text>
      <IngredientCard
        lines={kept.ingredients}
        row={(line) => <IngredientRow ingredient={line} />}
      />
      <Text className="font-language text-label text-ink-mid">
        {madeWords(rawTotal(kept.ingredients).grams, kept.cookedGrams)}
      </Text>
    </FormPage>
  );
}
