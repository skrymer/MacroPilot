import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { grams, kcal, spokenGrams, spokenKcal } from '@/components/figures';
import { FormPage } from '@/components/FormPage';
import { Hairline } from '@/components/Hairline';
import { NameHeading } from '@/components/NameHeading';
import { RecipePreview } from '@/components/RecipePreview';
import { madeWords } from '@/components/recipeWords';
import { Row } from '@/components/Row';
import { Text } from '@/components/Text';
import { ingredientCalories, isWeighed, rawTotal } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';
import { useKeptRecipe } from '@/storage/useRecipes';

/** A weighed Recipe's page: its figures per 100 g, its Ingredients and its weights, and Edit (#394). */
export default function RecipePage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kept } = useKeptRecipe(id);
  // Only a weighed Recipe has figures per 100 g and a weight it makes.
  if (!kept || !isWeighed(kept)) return null;
  return (
    <FormPage
      title="Recipe"
      onCancel={() => router.back()}
      action="Edit"
      onAction={() => router.navigate({ pathname: '/add-recipe', params: { recipe: id } })}
    >
      <NameHeading name={kept.name} />
      <RecipePreview ingredients={kept.ingredients} cookedGrams={kept.cookedGrams} />
      <Text className="font-language-bold text-body text-ink">Ingredients</Text>
      <View className="overflow-hidden rounded-card bg-surface-lift">
        {kept.ingredients.map(({ food, grams: weight }, i) => {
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
      <Text className="font-language text-label text-ink-mid">
        {madeWords(rawTotal(kept.ingredients).grams, kept.cookedGrams)}
      </Text>
    </FormPage>
  );
}
