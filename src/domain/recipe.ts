import { isPortion } from './entry';
import { caloriesPer100g, isFoodName, type Food, type Macros } from './food';

/** A Food in a Recipe and the grams of it put in, weighed as it went in. */
export type Ingredient = { food: Food; grams: number };

/**
 * A kept Recipe: its name and its Ingredients, in the order they went in; once weighed, its Cooked
 * weight and the Food it is (CONTEXT.md, *Recipe*). Not weighed yet while it has neither.
 */
export type Recipe = {
  id: number;
  name: string;
  ingredients: Ingredient[];
  cookedGrams?: number;
  foodId?: number;
};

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

/**
 * Unrounded: a weighed Recipe's Macros per 100 g, its Ingredients' grams of each spread over its
 * Cooked weight. Fibre and alcohol are what the Ingredients state, summed, and Not stated only where
 * none states any, so its Calories are always its Ingredients' (CONTEXT.md, *Recipe*).
 */
export function weighedMacros(ingredients: readonly Ingredient[], cookedGrams: number): Macros {
  // A Cooked weight, as an Ingredient's grams, is more than 0 (CONTEXT.md, *Ingredient*).
  if (!isPortion(cookedGrams)) throw new Error('a Cooked weight must be more than 0');
  const spread = (of: (macros: Macros) => number | undefined) => {
    const stated = ingredients.filter(({ food }) => of(food.macros) !== undefined);
    if (stated.length === 0) return undefined;
    const grams = stated.reduce(
      (sum, { food, grams: put }) => sum + (of(food.macros)! * put) / 100,
      0,
    );
    return (grams * 100) / cookedGrams;
  };
  return {
    protein: spread(({ protein }) => protein)!,
    carbohydrate: spread(({ carbohydrate }) => carbohydrate)!,
    fat: spread(({ fat }) => fat)!,
    fibre: spread(({ fibre }) => fibre),
    alcohol: spread(({ alcohol }) => alcohol),
  };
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
