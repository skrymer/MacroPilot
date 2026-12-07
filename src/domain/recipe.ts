import { isPortion } from './entry';
import { caloriesPer100g, isFoodName, type Food } from './food';

/** A Food in a Recipe and the grams of it put in, weighed as it went in. */
export type Ingredient = { food: Food; grams: number };

/** A kept Recipe Not weighed yet: its name and its Ingredients, in the order they went in. */
export type Recipe = { id: number; name: string; ingredients: Ingredient[] };

/** What a Recipe's Ingredients weigh and give raw. */
export type RawTotal = { grams: number; calories: number };

/** A Recipe is kept as soon as it has a name and one Ingredient (CONTEXT.md, *Recipe*). */
export function isKept(name: string, ingredients: readonly Ingredient[]): boolean {
  return isFoodName(name) && ingredients.length > 0;
}

/** Grams, as a Weighed Entry's, are more than 0. */
export function ingredient(food: Food, grams: number): Ingredient {
  if (!isPortion(grams)) throw new Error('grams must be more than 0');
  return { food, grams };
}

/** A Food already in the Recipe stays one line, where it was, at the grams last given. */
export function withIngredient(
  ingredients: readonly Ingredient[],
  added: Ingredient,
): Ingredient[] {
  const held = ingredients.some(({ food }) => food.id === added.food.id);
  return held
    ? ingredients.map((line) => (line.food.id === added.food.id ? added : line))
    : [...ingredients, added];
}

/** Unrounded: the grams of the Food at its calories per 100 g. */
export function ingredientCalories({ food, grams }: Ingredient): number {
  return (caloriesPer100g(food.macros) * grams) / 100;
}

/** Unrounded: each Ingredient's calories are its grams of its Food's per 100 g. */
export function rawTotal(ingredients: readonly Ingredient[]): RawTotal {
  return {
    grams: ingredients.reduce((sum, { grams }) => sum + grams, 0),
    calories: ingredients.reduce((sum, line) => sum + ingredientCalories(line), 0),
  };
}
