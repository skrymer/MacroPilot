import { ingredientCalories, type Ingredient } from '@/domain/recipe';
import { shownName } from '@/domain/shownName';

import { grams, kcal, spokenGrams, spokenKcal } from './figures';
import { Row } from './Row';

/**
 * An Ingredient as Log's row: its Food's name, its grams under it and its kcal at the right as a weighed
 * figure, on step 1 and a weighed Recipe's page alike.
 */
export function IngredientRow({
  ingredient,
  onPress,
  onDelete,
}: {
  ingredient: Ingredient;
  onPress?: () => void;
  onDelete?: () => void;
}) {
  const { food, grams: weight } = ingredient;
  const calories = ingredientCalories(ingredient);
  return (
    <Row
      name={shownName(food.name)}
      detail={grams(weight)}
      figure={kcal(calories)}
      spoken={`${shownName(food.name)}, ${spokenGrams(weight)}, ${spokenKcal(calories)}`}
      onPress={onPress}
      onDelete={onDelete}
    />
  );
}
